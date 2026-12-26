from datetime import UTC, datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from time import time
from typing import Annotated

from argon2 import PasswordHasher, Type
from argon2.exceptions import VerificationError
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import APIKeyCookie
from pydantic import BaseModel, ConfigDict, EmailStr
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .db import get_db, settings
from .models import Audit, LoginSession, Profile, RateLimit, RolePermission, User, UserRole

DB = Annotated[Session, Depends(get_db)]
SECURE = settings().public_origin.startswith("https:")
COOKIE = "__Host-nx" if SECURE else "nx_session"
auth_cookie = APIKeyCookie(name=COOKIE, auto_error=False)
hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=2, type=Type.ID)
dummy = hasher.hash(token_urlsafe(32))
TTL = 7 * 86400


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Message(BaseModel):
    message: str


class Person(BaseModel):
    id: str
    name: str
    email: EmailStr
    verified: bool
    firebase: bool
    admin: bool
    path_id: str | None


def now() -> datetime:
    return datetime.now(UTC)


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def check_password(stored: str, password: str) -> bool:
    try:
        return hasher.verify(stored, password)
    except VerificationError:
        return False


def limit(db: Session, subject: str, maximum: int, window: int = 900) -> None:
    # PostgreSQL serializes increments even when requests hit different processes.
    bucket = int(time()) // window
    key = digest(f"{subject}/{bucket}")
    insert_hit = insert(RateLimit).values(key=key, hits=1, expiration=(bucket + 1) * window)
    hits = db.scalar(
        insert_hit.on_conflict_do_update(
            index_elements=["key"], set_={"hits": RateLimit.hits + 1}
        ).returning(RateLimit.hits)
    )
    db.commit()
    if hits is None or hits > maximum:
        raise HTTPException(
            429,
            "Too many attempts. Please try again later.",
            headers={"Retry-After": str(window - int(time()) % window)},
        )


def throttle_auth(db: Session, request: Request, key: str):
    peer = request.client.host if request.client else "local"
    limit(db, "peer:" + peer, 120)
    limit(db, "auth:" + key, 12)


def audit(db: Session, user_id: str | None, action: str, subject: str | None = None):
    db.add(Audit(user_id=user_id, action=action, subject=subject))


def permission(db: Session, user_id: str, required: str) -> bool:
    return (
        db.scalar(
            select(UserRole.role_id)
            .join(RolePermission, RolePermission.role_id == UserRole.role_id)
            .where(UserRole.user_id == user_id, RolePermission.permission_id == required)
            .limit(1)
        )
        is not None
    )


def person(db: Session, u: User) -> Person:
    profile = db.get(Profile, u.id)
    return Person(
        id=u.id,
        name=u.name,
        email=u.email,
        verified=u.verified,
        firebase=u.firebase_uid is not None,
        admin=permission(db, u.id, "platform.manage"),
        path_id=profile.path_id if profile else None,
    )


def open_session(db: Session, request: Request, response: Response, user: User):
    ttl = 3600 if user.firebase_uid else TTL
    token = token_urlsafe(32)
    old = request.cookies.get(COOKIE)
    if old:
        db.execute(delete(LoginSession).where(LoginSession.token_hash == digest(old)))
    db.add(
        LoginSession(
            user_id=user.id,
            token_hash=digest(token),
            device=request.headers.get("user-agent", "Unknown browser")[:240],
            expires_at=now() + timedelta(seconds=ttl),
        )
    )
    response.set_cookie(
        COOKIE, token, max_age=ttl, httponly=True, secure=SECURE, samesite="lax", path="/"
    )


def forget(response: Response):
    response.delete_cookie(COOKIE, secure=SECURE, httponly=True, samesite="lax", path="/")


def optional_user(db: DB, token: Annotated[str | None, Depends(auth_cookie)]) -> User | None:
    if not token:
        return None
    return db.scalar(
        select(User)
        .join(LoginSession)
        .where(
            LoginSession.token_hash == digest(token),
            LoginSession.expires_at > now(),
            User.disabled.is_(False),
            User.firebase_uid.is_not(None)
            if settings().auth_provider == "firebase"
            else User.firebase_uid.is_(None),
        )
    )


def require_user(current: Annotated[User | None, Depends(optional_user)]) -> User:
    if current is None:
        raise HTTPException(401, "Sign in to continue.")
    return current


Me = Annotated[User, Depends(require_user)]


def require_admin(db: DB, user: Me) -> User:
    if not user.verified or not permission(db, user.id, "platform.manage"):
        raise HTTPException(403, "Administrator access required.")
    return user


Admin = Annotated[User, Depends(require_admin)]

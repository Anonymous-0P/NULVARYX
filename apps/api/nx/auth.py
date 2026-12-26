from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import EmailStr, Field, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from .mail import issue
from .models import EmailToken, LoginSession, User, UserRole
from .security import (
    COOKIE,
    DB,
    Input,
    Me,
    Message,
    Person,
    audit,
    check_password,
    digest,
    dummy,
    forget,
    hasher,
    limit,
    now,
    open_session,
    optional_user,
    person,
    throttle_auth,
)

router = APIRouter(tags=["Identity"])
Password = Annotated[str, Field(min_length=12, max_length=128)]


class Email(Input):
    email: EmailStr


class Login(Email):
    password: str = Field(min_length=1, max_length=128)


class Register(Email):
    name: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=60, pattern=r"^[^\x00-\x1F\x7F]+$"
        ),
    ]
    password: Password


class Token(Input):
    token: str = Field(pattern=r"^[a-zA-Z0-9_-]{43}$")


class Reset(Token):
    password: Password


class Confirm(Input):
    password: str = Field(min_length=1, max_length=128)


class Device(Input):
    id: str
    device: str
    created_at: datetime
    expires_at: datetime
    current: bool


@router.post("/auth/register", status_code=201)
def register(
    body: Register, request: Request, response: Response, tasks: BackgroundTasks, db: DB
) -> Person:
    email = body.email.lower()
    throttle_auth(db, request, email)
    user = db.scalar(
        insert(User)
        .values(name=body.name, email=email, password_hash=hasher.hash(body.password))
        .on_conflict_do_nothing()
        .returning(User)
    )
    if not user:
        raise HTTPException(409, "Unable to register. Try signing in or resetting your password.")
    db.add(UserRole(user_id=user.id, role_id="student"))
    open_session(db, request, response, user)
    issue(db, tasks, user, "verify")
    audit(db, user.id, "account.created")
    db.commit()
    return person(db, user)


@router.post("/auth/login")
def login(body: Login, request: Request, response: Response, db: DB) -> Person:
    email = body.email.lower()
    throttle_auth(db, request, email)
    user = db.scalar(select(User).where(User.email == email).with_for_update())
    if (
        not check_password(user.password_hash if user else dummy, body.password)
        or not user
        or user.disabled
    ):
        audit(db, None, "login.denied")
        db.commit()
        raise HTTPException(401, "Sign-in failed. Check your email and password.")
    if hasher.check_needs_rehash(user.password_hash):
        user.password_hash = hasher.hash(body.password)
    open_session(db, request, response, user)
    audit(db, user.id, "login.succeeded")
    db.commit()
    return person(db, user)


@router.get("/users/me")
def me(db: DB, user: Annotated[User | None, Depends(optional_user)]) -> Person | None:
    return person(db, user) if user else None


@router.post("/auth/logout")
def logout(db: DB, request: Request, response: Response) -> Message:
    db.execute(
        delete(LoginSession).where(
            LoginSession.token_hash == digest(request.cookies.get(COOKIE, ""))
        )
    )
    db.commit()
    forget(response)
    return Message(message="Signed out.")


@router.get("/auth/sessions")
def devices(db: DB, user: Me, request: Request) -> list[Device]:
    items = db.scalars(
        select(LoginSession)
        .where(LoginSession.user_id == user.id, LoginSession.expires_at > now())
        .order_by(LoginSession.created_at.desc())
    )
    return [
        Device(
            id=s.id,
            device=s.device,
            created_at=s.created_at,
            expires_at=s.expires_at,
            current=s.token_hash == digest(request.cookies[COOKIE]),
        )
        for s in items
    ]


@router.delete("/auth/sessions/{session_id}")
def revoke(session_id: str, db: DB, user: Me) -> Message:
    result = db.scalar(
        delete(LoginSession)
        .where(LoginSession.id == session_id, LoginSession.user_id == user.id)
        .returning(LoginSession.id)
    )
    if not result:
        raise HTTPException(404, "Session not found.")
    audit(db, user.id, "device.revoked")
    db.commit()
    return Message(message="Device signed out.")


@router.post("/auth/forgot")
def forgot(body: Email, db: DB, tasks: BackgroundTasks, request: Request) -> Message:
    email = body.email.lower()
    throttle_auth(db, request, "forgot:" + email)
    user = db.scalar(select(User).where(User.email == email, User.disabled.is_(False)))
    if user:
        issue(db, tasks, user, "reset")
        db.commit()
    return Message(message="If the address has an active account, a reset link is on its way.")


@router.post("/auth/resend")
def resend(db: DB, tasks: BackgroundTasks, user: Me) -> Message:
    limit(db, "verify:" + user.id, 4)
    if not user.verified:
        issue(db, tasks, user, "verify")
        db.commit()
    return Message(message="Check your email for the latest verification link.")


def consume(db: DB, body: Token, purpose: str) -> User:
    owner = db.scalar(
        delete(EmailToken)
        .where(
            EmailToken.token_hash == digest(body.token),
            EmailToken.purpose == purpose,
            EmailToken.expires_at > now(),
        )
        .returning(EmailToken.user_id)
    )
    user = db.scalar(
        select(User).where(User.id == owner, User.disabled.is_(False)).with_for_update()
    )
    if not user:
        raise HTTPException(400, "Link invalid or expired. Request a new one.")
    return user


@router.post("/auth/verify")
def verify(body: Token, db: DB) -> Message:
    user = consume(db, body, "verify")
    user.verified = True
    audit(db, user.id, "email.verified")
    db.commit()
    return Message(message="Email verified.")


@router.post("/auth/reset")
def reset(body: Reset, db: DB, response: Response) -> Message:
    user = consume(db, body, "reset")
    user.password_hash = hasher.hash(body.password)
    db.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
    audit(db, user.id, "password.reset")
    db.commit()
    forget(response)
    return Message(message="Password reset. Sign in again on your devices.")


@router.delete("/users/me")
def erase(body: Confirm, db: DB, user: Me, response: Response) -> Message:
    limit(db, "delete:" + user.id, 5)
    if not check_password(user.password_hash, body.password):
        raise HTTPException(403, "Incorrect password.")
    if db.get(UserRole, (user.id, "platform-admin")):
        raise HTTPException(409, "Remove administrative privileges before deleting this account.")
    audit(db, None, "account.deleted")
    db.delete(user)
    db.commit()
    forget(response)
    return Message(message="Account deleted.")

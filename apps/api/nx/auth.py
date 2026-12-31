from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from . import firebase
from .db import settings
from .education import dashboard
from .mail import issue
from .models import EmailToken, LoginSession, RateLimit, User, UserRole
from .notifications import NotificationCenter, notification_center
from .planner import StudyPlan, is_student, study_plan
from .schemas import Dashboard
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
from .workspace import Workspace, workspace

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


class Google(Input):
    id_token: str = Field(
        min_length=32,
        max_length=8192,
        pattern=r"^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$",
    )


class Confirm(Input):
    password: str = Field(min_length=1, max_length=128)


class Resend(Input):
    password: str | None = Field(default=None, min_length=1, max_length=128)


class Device(Input):
    id: str
    device: str
    created_at: datetime
    expires_at: datetime
    current: bool


def firebase_session(
    body: Register | Login,
    request: Request,
    response: Response,
    db: DB,
    tasks: BackgroundTasks | None = None,
) -> Person:
    email = body.email.lower()
    creating = isinstance(body, Register)
    if creating and db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "Unable to register. Try signing in or resetting your password.")
    identity = firebase.authenticate(email, body.password, create=creating)
    return finish_sign_in(
        identity,
        email,
        body.name if isinstance(body, Register) else "Learner",
        request,
        response,
        db,
        creating,
        tasks,
    )


@router.get("/auth/google/config")
def google_config() -> dict[str, str] | None:
    if not firebase.enabled():
        return None
    return (
        {
            "apiKey": settings().firebase_web_api_key.get_secret_value(),
            "authDomain": "nulvaryx-c07fb.firebaseapp.com",
            "projectId": "nulvaryx-c07fb",
            "appId": "1:81921757531:web:44607ec520d0a54d2dca7e",
        }
        if settings().firebase_web_api_key.get_secret_value()
        else None
    )


def consume_google_token(db: DB, token: str) -> None:
    # The same proof cannot authorize another login or a later account deletion.
    key = digest("google-token:" + token)
    used = db.scalar(
        insert(RateLimit)
        .values(key=key, expiration=int(now().timestamp()) + 600, hits=1)
        .on_conflict_do_nothing()
        .returning(RateLimit.key)
    )
    if not used:
        raise HTTPException(401, "Please sign in with Google again.")


@router.post("/auth/google")
def google_login(body: Google, request: Request, response: Response, db: DB) -> Person:
    if not google_config():
        raise HTTPException(403, "Google sign-in unavailable.")
    limit(db, "google:" + (request.client.host if request.client else "local"), 120)
    identity, email, name = firebase.google_identity(body.id_token)
    consume_google_token(db, body.id_token)
    return finish_sign_in(identity, email, name, request, response, db)


def finish_sign_in(
    identity: firebase.Identity,
    email: str,
    name: str,
    request: Request,
    response: Response,
    db: DB,
    creating: bool = False,
    tasks: BackgroundTasks | None = None,
) -> Person:
    # A first login may follow an interrupted registration or a Firebase import.
    user = db.scalar(
        insert(User)
        .values(
            name=name,
            email=email,
            firebase_uid=identity.uid,
            firebase_password_time=identity.password_time,
            verified=identity.verified,
        )
        .on_conflict_do_nothing()
        .returning(User)
    )
    if user:
        if tasks and not identity.verified:
            tasks.add_task(firebase.send_verification, identity)
        db.add(UserRole(user_id=user.id, role_id="student"))
        audit(db, user.id, "account.created")
    else:
        user = db.scalar(select(User).where(User.firebase_uid == identity.uid).with_for_update())
        if not user or user.disabled or user.email != email or creating:
            audit(db, None, "login.denied")
            db.commit()
            raise HTTPException(401, firebase.DENIED)
        if user.firebase_password_time != identity.password_time:
            if (user.firebase_password_time or 0) > identity.password_time:
                raise HTTPException(401, firebase.DENIED)
            db.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
            user.firebase_password_time = identity.password_time
        user.verified = identity.verified
    open_session(db, request, response, user)
    audit(db, user.id, "login.succeeded")
    db.commit()
    return person(db, user)


@router.post("/auth/register", status_code=201)
def register(
    body: Register, request: Request, response: Response, tasks: BackgroundTasks, db: DB
) -> Person:
    email = body.email.lower()
    throttle_auth(db, request, email)
    if firebase.enabled():
        return firebase_session(body, request, response, db, tasks)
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
    if firebase.enabled():
        return firebase_session(body, request, response, db)
    user = db.scalar(
        select(User).where(User.email == email, User.firebase_uid.is_(None)).with_for_update()
    )
    if (
        not check_password(
            user.password_hash if user and user.password_hash else dummy, body.password
        )
        or not user
        or not user.password_hash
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


class LearningExport(BaseModel):
    account: Person
    learning: Dashboard
    study_plan: StudyPlan
    workspace: Workspace
    notifications: NotificationCenter


@router.get("/users/me/export")
def export_learning(db: DB, user: Me) -> LearningExport:
    return LearningExport(
        account=person(db, user),
        learning=dashboard(db, user),
        study_plan=study_plan(db, user) if is_student(db, user) else StudyPlan(items=[]),
        workspace=workspace(db, user),
        notifications=notification_center(db, user),
    )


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
    if firebase.enabled():
        firebase.recover(email)
        return Message(
            message="If the address has an active account, a reset link is on its way."
        )
    user = db.scalar(
        select(User).where(
            User.email == email, User.disabled.is_(False), User.firebase_uid.is_(None)
        )
    )
    if user:
        issue(db, tasks, user, "reset")
        db.commit()
    return Message(message="If the address has an active account, a reset link is on its way.")


@router.post("/auth/resend")
def resend(db: DB, tasks: BackgroundTasks, user: Me, body: Resend | None = None) -> Message:
    limit(db, "verify:" + user.id, 4)
    if user.firebase_uid:
        if not body or not body.password:
            raise HTTPException(403, "Enter your current password.")
        identity = firebase.authenticate(user.email, body.password)
        if identity.uid != user.firebase_uid:
            raise HTTPException(403, "Account mismatch.")
        if identity.verified:
            user.verified = True
            db.commit()
            return Message(message="Email verified.")
        firebase.verify_email(identity)
        return Message(message="Check your email, then sign in again to refresh verification.")
    if not user.verified:
        issue(db, tasks, user, "verify")
        db.commit()
    return Message(message="Check your email for the latest verification link.")


def consume(db: DB, body: Token, purpose: str) -> User:
    if firebase.enabled():
        raise HTTPException(400, "Use the link provided by Firebase.")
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
        select(User)
        .where(User.id == owner, User.disabled.is_(False), User.firebase_uid.is_(None))
        .with_for_update()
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
def erase(body: Confirm | Google, db: DB, user: Me, response: Response) -> Message:
    limit(db, "delete:" + user.id, 5)
    if db.get(UserRole, (user.id, "platform-admin")):
        raise HTTPException(409, "Remove administrative privileges before deleting this account.")
    if user.firebase_uid:
        if isinstance(body, Google):
            if not google_config():
                raise HTTPException(403, "Google sign-in unavailable.")
            identity, email, _ = firebase.google_identity(body.id_token)
            if email != user.email:
                raise HTTPException(403, "Account mismatch.")
            consume_google_token(db, body.id_token)
        else:
            identity = firebase.authenticate(user.email, body.password)
        if identity.uid != user.firebase_uid:
            raise HTTPException(403, "Account mismatch.")
        firebase.call("delete", idToken=identity.token)
    elif (
        not isinstance(body, Confirm)
        or not user.password_hash
        or not check_password(user.password_hash, body.password)
    ):
        raise HTTPException(403, "Incorrect password.")
    audit(db, None, "account.deleted")
    db.delete(user)
    db.commit()
    forget(response)
    return Message(message="Account deleted.")

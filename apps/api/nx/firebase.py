"""Server-side Firebase Auth REST client. Never persist or log provider responses."""

import json
from base64 import urlsafe_b64decode
from dataclasses import dataclass
from http.client import HTTPException as TransportError
from http.client import HTTPSConnection
from time import time
from typing import Any
from urllib.parse import quote

from fastapi import HTTPException
from pydantic import EmailStr, TypeAdapter

from .db import settings

UNAVAILABLE = "Firebase authentication is unavailable. Please try again later."
DENIED = "Sign-in failed. Check your email and password."


def enabled() -> bool:
    return settings().auth_provider == "firebase"


def call(action: str, **payload: object) -> dict[str, Any]:
    key = quote(settings().firebase_api_key.get_secret_value(), safe="")
    connection = HTTPSConnection("identitytoolkit.googleapis.com", timeout=8)
    try:
        connection.request(
            "POST",
            f"/v1/accounts:{action}?key={key}",
            json.dumps(payload).encode(),
            {"Content-Type": "application/json"},
        )
        response = connection.getresponse()
        data = json.loads(response.read(65536))
    except (OSError, TransportError, ValueError):
        raise HTTPException(503, UNAVAILABLE) from None
    finally:
        connection.close()
    if not isinstance(data, dict):
        raise HTTPException(503, UNAVAILABLE)
    if response.status == 200:
        return data
    error = data.get("error")
    code = str(error.get("message", "")).split(" ")[0] if isinstance(error, dict) else ""
    if code in {
        "INVALID_LOGIN_CREDENTIALS",
        "EMAIL_NOT_FOUND",
        "INVALID_PASSWORD",
        "INVALID_ID_TOKEN",
        "TOKEN_EXPIRED",
        "USER_NOT_FOUND",
        "USER_DISABLED",
        "INVALID_EMAIL",
    }:
        raise HTTPException(401, DENIED)
    if code == "EMAIL_EXISTS":
        raise HTTPException(409, "Unable to register. Try signing in or resetting your password.")
    if code in {"WEAK_PASSWORD", "PASSWORD_DOES_NOT_MEET_REQUIREMENTS"}:
        raise HTTPException(422, "Choose a stronger password.")
    if response.status == 429 or code == "TOO_MANY_ATTEMPTS_TRY_LATER":
        raise HTTPException(429, "Too many attempts. Please try again later.")
    raise HTTPException(503, UNAVAILABLE)


@dataclass(frozen=True, repr=False)
class Identity:
    uid: str
    token: str
    verified: bool
    password_time: int


def authenticate(email: str, password: str, *, create: bool = False) -> Identity:
    result = call(
        "signUp" if create else "signInWithPassword",
        email=email,
        password=password,
        returnSecureToken=True,
    )
    token = result.get("idToken")
    uid = result.get("localId")
    if (
        not isinstance(token, str)
        or not token
        or not isinstance(uid, str)
        or not 1 <= len(uid) <= 128
    ):
        raise HTTPException(503, UNAVAILABLE)
    account = lookup(token)
    if (
        account.get("localId") != uid
        or str(account.get("email")).lower() != email
        or account.get("disabled")
    ):
        raise HTTPException(401, DENIED)
    return Identity(uid, token, account.get("emailVerified") is True, password_time(account))


def lookup(token: str) -> dict[str, Any]:
    users = call("lookup", idToken=token).get("users")
    if not isinstance(users, list) or len(users) != 1 or not isinstance(users[0], dict):
        raise HTTPException(503, UNAVAILABLE)
    return users[0]


def password_time(account: dict[str, Any]) -> int:
    stamp = account.get("passwordUpdatedAt", 0)
    if not isinstance(stamp, (int, float)) or not 0 <= stamp < 2**63:
        raise HTTPException(503, UNAVAILABLE)
    return int(stamp)


def google_identity(token: str) -> tuple[Identity, str, str]:
    # Firebase validates this exact ID token before we read any claims from it.
    account = lookup(token)
    denied = HTTPException(401, "Google sign-in failed. Please try again.")
    try:
        _, payload, _ = token.split(".")
        claims = json.loads(urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        email = TypeAdapter(EmailStr).validate_python(account.get("email")).lower()
    except ValueError:
        raise denied from None
    uid = account.get("localId")
    if (
        not isinstance(claims, dict)
        or not isinstance(uid, str)
        or not 1 <= len(uid) <= 128
        or claims.get("sub") != uid
        or claims.get("aud") != "nulvaryx-c07fb"
        or claims.get("iss") != "https://securetoken.google.com/nulvaryx-c07fb"
        or not isinstance(claims.get("firebase"), dict)
        or claims["firebase"].get("sign_in_provider") != "google.com"
        or not isinstance(claims.get("auth_time"), int)
        or not -60 <= time() - claims["auth_time"] <= 300
        or account.get("disabled")
        or account.get("emailVerified") is not True
        or claims.get("email_verified") is not True
        or str(claims.get("email")).lower() != email
    ):
        raise denied
    name = " ".join(str(account.get("displayName") or "").split())[:60] or "Learner"
    return Identity(uid, token, True, password_time(account)), email, name


def verify_email(identity: Identity) -> None:
    call("sendOobCode", requestType="VERIFY_EMAIL", idToken=identity.token)


def send_verification(identity: Identity) -> None:
    try:
        verify_email(identity)
    except HTTPException:
        # Signup is complete. Settings allows an explicit retry.
        pass


def recover(email: str) -> None:
    try:
        call("sendOobCode", requestType="PASSWORD_RESET", email=email)
    except HTTPException as exc:
        if exc.status_code != 401:
            raise

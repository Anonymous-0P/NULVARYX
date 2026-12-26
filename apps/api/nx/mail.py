import logging
import smtplib
import ssl
from datetime import timedelta
from email.message import EmailMessage
from secrets import token_urlsafe

from fastapi import BackgroundTasks
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .db import settings
from .models import EmailToken, User
from .security import digest, now


def deliver(recipient: str, purpose: str, token: str):
    config = settings()
    link = f"{config.public_origin}/{purpose}#token={token}"
    subject = "Verify your email" if purpose == "verify" else "Reset your password"
    body = f"NULVARYX\n\n{subject}\n\n{link}\n\nThis link expires in 30 minutes. Ignore it if you did not request it."
    try:
        if not config.smtp_host and config.app_env != "production":
            directory = config.mailbox_dir
            directory.mkdir(parents=True, exist_ok=True, mode=0o700)
            file = directory / f"{now():%Y%m%d-%H%M%S%f}-{purpose}-{token_urlsafe(6)}.txt"
            with file.open("x", encoding="utf8") as handle:
                handle.write(f"To: {recipient}\n{body}")
            file.chmod(0o600)
            return
        message = EmailMessage()
        message["Subject"] = subject
        message["To"] = recipient
        message["From"] = config.mail_from
        message.set_content(body)
        with smtplib.SMTP(config.smtp_host, config.smtp_port, timeout=12) as client:
            client.starttls(context=ssl.create_default_context())
            client.login(config.smtp_user, config.smtp_password.get_secret_value())
            client.send_message(message)
    except (OSError, smtplib.SMTPException):
        logging.getLogger(__name__).error(
            "Mail delivery failed for %s. Check the configured transport.", purpose
        )


def issue(db: Session, tasks: BackgroundTasks, user: User, purpose: str):
    token = token_urlsafe(32)
    fields = {"token_hash": digest(token), "expires_at": now() + timedelta(minutes=30)}
    stmt = insert(EmailToken).values(user_id=user.id, purpose=purpose, **fields)
    db.execute(stmt.on_conflict_do_update(index_elements=["user_id", "purpose"], set_=fields))
    tasks.add_task(deliver, user.email, purpose, token)

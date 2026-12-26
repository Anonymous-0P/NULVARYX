from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")
    database_url: SecretStr
    public_origin: str = "http://localhost:3000"
    app_env: Literal["development", "testing", "production"] = "development"
    auth_provider: Literal["local", "firebase"] = "local"
    firebase_web_api_key: SecretStr = SecretStr("")
    firebase_api_key: SecretStr = SecretStr("")
    local_machines: bool = True
    mailbox_dir: Path = ROOT / ".local/mail"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    mail_from: str = "academy@nulvaryx.local"

    @model_validator(mode="after")
    def validate_deployment(self):
        if self.auth_provider == "firebase" and not self.firebase_api_key.get_secret_value():
            raise ValueError("Firebase requires FIREBASE_API_KEY")
        url = urlsplit(self.public_origin)
        if (
            url.scheme not in {"http", "https"}
            or not url.hostname
            or url.path
            or url.query
            or url.fragment
            or url.username
        ):
            raise ValueError("Use an exact public origin, without a path")
        if self.app_env == "production" and (
            url.scheme != "https"
            or not self.smtp_host
            or not self.smtp_user
            or not self.smtp_password.get_secret_value()
            or self.mail_from.endswith(".local")
        ):
            raise ValueError("Production requires HTTPS, sender and authenticated SMTP")
        if self.app_env != "production" and url.hostname not in {"localhost", "127.0.0.1", "::1"}:
            raise ValueError("Development requires a loopback origin")
        if not self.database_url.get_secret_value().startswith("postgresql+psycopg://"):
            raise ValueError("Expected a PostgreSQL URL with psycopg")
        return self


@lru_cache
def settings() -> Settings:
    return Settings()


engine = create_engine(
    settings().database_url.get_secret_value(), pool_pre_ping=True, hide_parameters=True
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db

"""Only dispositions and preferences persist. Event details stay in their source records."""

from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base
from .models import UserKey


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"
    user_id: Mapped[UserKey]
    reminders: Mapped[bool]
    completions: Mapped[bool]
    badges: Mapped[bool]


class NotificationState(Base):
    __tablename__ = "notification_states"
    user_id: Mapped[UserKey]
    source_key: Mapped[str] = mapped_column(String(96), primary_key=True)
    event_id: Mapped[str] = mapped_column(String(64))
    state: Mapped[str] = mapped_column(String(8))
    __table_args__ = (CheckConstraint("state IN ('unread','read','archived','deleted')"),)

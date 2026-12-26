from datetime import datetime
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import EmailStr, Field
from sqlalchemy import select

from .models import Inquiry
from .security import DB, Admin, Input, Message, audit, limit

router = APIRouter(tags=["Contact"])


class Letter(Input):
    category: Literal[
        "Learning", "Technical support", "University", "Responsible disclosure", "Privacy"
    ]
    email: EmailStr
    message: str = Field(min_length=15, max_length=2500)


class Ticket(Letter):
    id: str
    created_at: datetime


@router.post("/contact", status_code=201)
def contact(body: Letter, db: DB, request: Request) -> Message:
    peer = request.client.host if request.client else "local"
    limit(db, "contact:" + peer, 15)
    limit(db, "letter:" + body.email.lower(), 4)
    inquiry = Inquiry(**body.model_dump())
    db.add(inquiry)
    db.commit()
    return Message(
        message="Saved to this installation’s administrator inbox. Reference "
        + inquiry.id[:10]
        + "."
    )


@router.get("/admin/inbox")
def inbox(user: Admin, db: DB, page: int = Query(1, ge=1, le=10000)) -> list[Ticket]:
    entries = db.scalars(
        select(Inquiry)
        .order_by(Inquiry.created_at.desc(), Inquiry.id)
        .offset((page - 1) * 10)
        .limit(10)
    ).all()
    audit(db, user.id, "inbox.opened")
    db.commit()
    return [Ticket.model_validate(i, from_attributes=True) for i in entries]


@router.delete("/admin/inbox/{key}")
def remove(key: str, user: Admin, db: DB) -> Message:
    item = db.get(Inquiry, key, with_for_update=True)
    if not item:
        raise HTTPException(404, "Message unavailable.")
    db.delete(item)
    audit(db, user.id, "inbox.deleted", key)
    db.commit()
    return Message(message="Message removed.")

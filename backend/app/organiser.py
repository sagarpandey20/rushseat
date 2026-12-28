from datetime import datetime
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import and_, func, select, update
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Booking, Event, Seat, User
from app.security import require_organiser

router = APIRouter(prefix="/organiser", tags=["organiser"])


class OrganiserEvent(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    venue: str
    starts_at: datetime
    seats_total: int
    booked: int
    checked_in: int


class CheckInRequest(BaseModel):
    ticket_code: UUID


class CheckInResponse(BaseModel):
    name: str
    seat: str


class Guest(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    booking_id: int
    row_label: str
    number: int
    name: str
    checked_in_at: Optional[datetime]


def get_own_event(db: Session, event_id: int, organiser: User) -> Event:
    event = db.get(Event, event_id)
    if event is None or event.organiser_id != organiser.id:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.get("/events", response_model=list[OrganiserEvent])
def my_events(
    organiser: User = Depends(require_organiser), db: Session = Depends(get_db)
):
    return db.execute(
        select(
            Event.id,
            Event.title,
            Event.venue,
            Event.starts_at,
            func.count(Seat.id).label("seats_total"),
            func.count(Booking.id).label("booked"),
            func.count(Booking.checked_in_at).label("checked_in"),
        )
        .join(Seat, Seat.event_id == Event.id)
        .outerjoin(
            Booking,
            and_(Booking.seat_id == Seat.id, Booking.status == "confirmed"),
        )
        .where(Event.organiser_id == organiser.id)
        .group_by(Event.id)
        .order_by(Event.starts_at)
    ).all()


@router.get("/events/{event_id}/guests", response_model=list[Guest])
def guest_list(
    event_id: int,
    organiser: User = Depends(require_organiser),
    db: Session = Depends(get_db),
):
    get_own_event(db, event_id, organiser)

    return db.execute(
        select(
            Booking.id.label("booking_id"),
            Seat.row_label,
            Seat.number,
            User.name,
            Booking.checked_in_at,
        )
        .join(Seat, Booking.seat_id == Seat.id)
        .join(User, Booking.user_id == User.id)
        .where(Seat.event_id == event_id, Booking.status == "confirmed")
        .order_by(Seat.row_label, Seat.number)
    ).all()


@router.post("/events/{event_id}/check-in", response_model=CheckInResponse)
def check_in(
    event_id: int,
    data: CheckInRequest,
    organiser: User = Depends(require_organiser),
    db: Session = Depends(get_db),
):
    get_own_event(db, event_id, organiser)

    ticket = db.execute(
        select(Booking.id, Seat.row_label, Seat.number, User.name)
        .join(Seat, Booking.seat_id == Seat.id)
        .join(User, Booking.user_id == User.id)
        .where(Booking.ticket_code == data.ticket_code, Seat.event_id == event_id)
    ).first()
    if ticket is None:
        raise HTTPException(status_code=404, detail="Not a ticket for this event")

    # Use the ticket once: the rule is inside the UPDATE, like booking a seat
    result = db.execute(
        update(Booking)
        .where(
            Booking.id == ticket.id,
            Booking.status == "confirmed",
            Booking.checked_in_at.is_(None),
        )
        .values(checked_in_at=func.now())
    )
    if result.rowcount == 0:
        status = db.scalar(select(Booking.status).where(Booking.id == ticket.id))
        detail = (
            "This booking was cancelled"
            if status == "cancelled"
            else "This ticket has already been used"
        )
        raise HTTPException(status_code=409, detail=detail)

    db.commit()
    return CheckInResponse(
        name=ticket.name, seat=f"{ticket.row_label}{ticket.number}"
    )

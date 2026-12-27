from datetime import datetime, timedelta
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Booking, Event, Seat, User
from app.security import get_current_user
from app.waitlist import release_seat

router = APIRouter(tags=["bookings"])

HOLD_TIME = timedelta(minutes=5)


class HoldResponse(BaseModel):
    seat_id: int
    held_until: datetime


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seat_id: int
    user_id: int
    status: str
    ticket_code: UUID


class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    ticket_code: UUID
    checked_in_at: Optional[datetime]
    row_label: str
    number: int
    title: str
    venue: str
    starts_at: datetime


@router.post("/seats/{seat_id}/hold", response_model=HoldResponse, status_code=201)
def hold_seat(
    seat_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Free seats and expired holds can both be taken
    held_until = db.scalar(
        update(Seat)
        .where(
            Seat.id == seat_id,
            or_(
                Seat.status == "free",
                and_(Seat.status == "held", Seat.held_until <= func.now()),
            ),
        )
        .values(
            status="held", held_by=user.id, held_until=func.now() + HOLD_TIME
        )
        .returning(Seat.held_until)
    )

    if held_until is None:
        if db.get(Seat, seat_id) is None:
            raise HTTPException(status_code=404, detail="Seat not found")
        raise HTTPException(status_code=409, detail="Seat already taken")

    db.commit()
    return HoldResponse(seat_id=seat_id, held_until=held_until)


@router.post(
    "/seats/{seat_id}/confirm", response_model=BookingResponse, status_code=201
)
def confirm_seat(
    seat_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Only the person holding the seat can confirm it, and only in time
    result = db.execute(
        update(Seat)
        .where(
            Seat.id == seat_id,
            Seat.status == "held",
            Seat.held_by == user.id,
            Seat.held_until > func.now(),
        )
        .values(status="booked", held_by=None, held_until=None)
    )
    if result.rowcount == 0:
        raise HTTPException(
            status_code=409, detail="You don't have an active hold on this seat"
        )

    booking = Booking(seat_id=seat_id, user_id=user.id)
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Seat already taken")
    return booking


@router.get("/holds/me", response_model=list[HoldResponse])
def my_holds(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    seats = db.scalars(
        select(Seat).where(
            Seat.status == "held",
            Seat.held_by == user.id,
            Seat.held_until > func.now(),
        )
    )
    return [HoldResponse(seat_id=s.id, held_until=s.held_until) for s in seats]


@router.delete("/seats/{seat_id}/hold", status_code=204)
def release_hold(
    seat_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Lock the seat so it can't be confirmed while we release it
    held_seat = db.scalar(
        select(Seat.id)
        .where(
            Seat.id == seat_id,
            Seat.status == "held",
            Seat.held_by == user.id,
            Seat.held_until > func.now(),
        )
        .with_for_update()
    )
    if held_seat is None:
        raise HTTPException(status_code=409, detail="You aren't holding this seat")

    release_seat(db, seat_id)
    db.commit()


@router.get("/bookings/me", response_model=list[TicketResponse])
def my_bookings(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return db.execute(
        select(
            Booking.id,
            Booking.status,
            Booking.ticket_code,
            Booking.checked_in_at,
            Seat.row_label,
            Seat.number,
            Event.title,
            Event.venue,
            Event.starts_at,
        )
        .join(Seat, Booking.seat_id == Seat.id)
        .join(Event, Seat.event_id == Event.id)
        .where(Booking.user_id == user.id)
        .order_by(Booking.id.desc())
    ).all()


@router.post("/bookings/{booking_id}/cancel", status_code=204)
def cancel_booking(
    booking_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Only your own, active, unused ticket can be cancelled
    seat_id = db.scalar(
        update(Booking)
        .where(
            Booking.id == booking_id,
            Booking.user_id == user.id,
            Booking.status == "confirmed",
            Booking.checked_in_at.is_(None),
        )
        .values(status="cancelled")
        .returning(Booking.seat_id)
    )
    if seat_id is None:
        raise HTTPException(status_code=404, detail="No active booking found")

    release_seat(db, seat_id)
    db.commit()

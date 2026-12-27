from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Event, Seat, User, WaitlistEntry
from app.security import get_current_user

router = APIRouter(prefix="/events/{event_id}/waitlist", tags=["waitlist"])

OFFER_TIME = timedelta(minutes=15)


class WaitlistResponse(BaseModel):
    status: str
    position: Optional[int] = None
    seat_id: Optional[int] = None
    offer_expires_at: Optional[datetime] = None


def lock_event(db: Session, event_id: int) -> Optional[Event]:
    # Joins and cancellations for one event take turns
    return db.scalar(select(Event).where(Event.id == event_id).with_for_update())


def release_seat(db: Session, seat_id: int) -> None:
    """Offer a cancelled seat to the first person waiting, or free it."""
    event_id = db.scalar(select(Seat.event_id).where(Seat.id == seat_id))
    lock_event(db, event_id)

    entry = db.scalar(
        select(WaitlistEntry)
        .where(
            WaitlistEntry.event_id == event_id, WaitlistEntry.status == "waiting"
        )
        .order_by(WaitlistEntry.id)
        .limit(1)
    )
    if entry is None:
        db.execute(update(Seat).where(Seat.id == seat_id).values(status="free"))
        return

    entry.offer_expires_at = db.scalar(
        update(Seat)
        .where(Seat.id == seat_id)
        .values(
            status="held",
            held_by=entry.user_id,
            held_until=func.now() + OFFER_TIME,
        )
        .returning(Seat.held_until)
    )
    entry.status = "offered"
    entry.seat_id = seat_id


def describe(db: Session, entry: WaitlistEntry) -> WaitlistResponse:
    if entry.status == "offered":
        return WaitlistResponse(
            status="offered",
            seat_id=entry.seat_id,
            offer_expires_at=entry.offer_expires_at,
        )
    position = db.scalar(
        select(func.count()).where(
            WaitlistEntry.event_id == entry.event_id,
            WaitlistEntry.status == "waiting",
            WaitlistEntry.id <= entry.id,
        )
    )
    return WaitlistResponse(status="waiting", position=position)


@router.post("", response_model=WaitlistResponse, status_code=201)
def join_waitlist(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if lock_event(db, event_id) is None:
        raise HTTPException(status_code=404, detail="Event not found")

    open_seat = db.scalar(
        select(Seat.id)
        .where(
            Seat.event_id == event_id,
            or_(
                Seat.status == "free",
                and_(Seat.status == "held", Seat.held_until <= func.now()),
            ),
        )
        .limit(1)
    )
    if open_seat is not None:
        raise HTTPException(status_code=409, detail="Seats are still available")

    entry = WaitlistEntry(event_id=event_id, user_id=user.id)
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Already on the waitlist")
    return describe(db, entry)


@router.get("/me", response_model=WaitlistResponse)
def my_waitlist_entry(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = db.scalar(
        select(WaitlistEntry)
        .where(
            WaitlistEntry.event_id == event_id, WaitlistEntry.user_id == user.id
        )
        .order_by(WaitlistEntry.id.desc())
        .limit(1)
    )
    if entry is None:
        raise HTTPException(status_code=404, detail="Not on the waitlist")
    return describe(db, entry)


@router.delete("/me", status_code=204)
def leave_waitlist(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.execute(
        delete(WaitlistEntry).where(
            WaitlistEntry.event_id == event_id,
            WaitlistEntry.user_id == user.id,
            WaitlistEntry.status == "waiting",
        )
    )
    db.commit()
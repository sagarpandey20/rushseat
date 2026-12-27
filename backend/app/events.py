from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Event, Seat, User
from app.security import require_organiser

router = APIRouter(prefix="/events", tags=["events"])


class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    venue: str = Field(min_length=1, max_length=200)
    starts_at: AwareDatetime
    rows: int = Field(ge=1, le=26)
    seats_per_row: int = Field(ge=1, le=50)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    venue: str
    starts_at: datetime


class EventListItem(EventResponse):
    seats_total: int
    seats_free: int


class SeatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    row_label: str
    number: int
    status: str


@router.post("", response_model=EventResponse, status_code=201)
def create_event(
    data: EventCreate,
    organiser: User = Depends(require_organiser),
    db: Session = Depends(get_db),
):
    if data.starts_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Event must be in the future")

    event = Event(
        title=data.title,
        venue=data.venue,
        starts_at=data.starts_at,
        organiser_id=organiser.id,
    )
    db.add(event)
    db.flush()

    for row_index in range(data.rows):
        row_label = chr(ord("A") + row_index)
        for number in range(1, data.seats_per_row + 1):
            db.add(Seat(event_id=event.id, row_label=row_label, number=number))

    db.commit()
    return event


@router.get("", response_model=list[EventListItem])
def list_events(db: Session = Depends(get_db)):
    is_open = or_(
        Seat.status == "free",
        and_(Seat.status == "held", Seat.held_until <= func.now()),
    )
    return db.execute(
        select(
            Event.id,
            Event.title,
            Event.venue,
            Event.starts_at,
            func.count(Seat.id).label("seats_total"),
            func.count(Seat.id).filter(is_open).label("seats_free"),
        )
        .join(Seat, Seat.event_id == Event.id)
        .where(Event.starts_at > func.now())
        .group_by(Event.id)
        .order_by(Event.starts_at)
    ).all()


@router.get("/{event_id}/seats", response_model=list[SeatResponse])
def list_seats(event_id: int, db: Session = Depends(get_db)):
    if db.get(Event, event_id) is None:
        raise HTTPException(status_code=404, detail="Event not found")

    # An expired hold counts as free
    current_status = case(
        (and_(Seat.status == "held", Seat.held_until <= func.now()), "free"),
        else_=Seat.status,
    ).label("status")

    return db.execute(
        select(Seat.id, Seat.row_label, Seat.number, current_status)
        .where(Seat.event_id == event_id)
        .order_by(Seat.row_label, Seat.number)
    ).all()

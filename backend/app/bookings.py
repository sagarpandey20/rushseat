from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Booking, Seat, User
from app.security import get_current_user

router = APIRouter(tags=["bookings"])


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seat_id: int
    user_id: int
    status: str
    ticket_code: UUID


@router.post("/seats/{seat_id}/book", response_model=BookingResponse, status_code=201)
def book_seat(
    seat_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Check and book in one atomic step
    result = db.execute(
        update(Seat)
        .where(Seat.id == seat_id, Seat.status == "free")
        .values(status="booked")
    )

    if result.rowcount == 0:
        if db.get(Seat, seat_id) is None:
            raise HTTPException(status_code=404, detail="Seat not found")
        raise HTTPException(status_code=409, detail="Seat already taken")

    booking = Booking(seat_id=seat_id, user_id=user.id)
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Seat already taken")
    return booking
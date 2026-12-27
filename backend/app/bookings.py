from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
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


# WARNING: deliberately unsafe. We fix this in Phase 6.
@router.post("/seats/{seat_id}/book", response_model=BookingResponse, status_code=201)
def book_seat(
    seat_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seat = db.get(Seat, seat_id)
    if seat is None:
        raise HTTPException(status_code=404, detail="Seat not found")

    # Step 1: check
    if seat.status != "free":
        raise HTTPException(status_code=409, detail="Seat already taken")

    # Step 2: book
    seat.status = "booked"
    booking = Booking(seat_id=seat.id, user_id=user.id)
    db.add(booking)
    db.commit()
    return booking
"""Check the database after a load test."""
import json
from pathlib import Path

from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import Booking, Seat

data = json.loads(Path(__file__).with_name("data.json").read_text())

with SessionLocal() as db:
    per_seat = db.execute(
        select(Seat.id, func.count(Booking.id))
        .outerjoin(
            Booking,
            (Booking.seat_id == Seat.id) & (Booking.status == "confirmed"),
        )
        .where(Seat.event_id == data["event_id"])
        .group_by(Seat.id)
    ).all()

counts = [count for _, count in per_seat]
print(f"Seats:           {len(counts)}")
print(f"Bookings:        {sum(counts)}")
print(f"Double bookings: {sum(count > 1 for count in counts)}")

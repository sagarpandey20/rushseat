"""Delete everything the load test created."""
from sqlalchemy import delete, select

from app.database import SessionLocal
from app.models import Booking, Event, Seat, User, WaitlistEntry

users = select(User.id).where(User.email.like("load%@example.com"))
events = select(Event.id).where(Event.title == "Load test", Event.organiser_id.in_(users))
seats = select(Seat.id).where(Seat.event_id.in_(events))

with SessionLocal() as db:
    options = {"synchronize_session": False}
    db.execute(delete(Booking).where(Booking.seat_id.in_(seats)), execution_options=options)
    db.execute(delete(WaitlistEntry).where(WaitlistEntry.event_id.in_(events)), execution_options=options)
    db.execute(delete(Seat).where(Seat.event_id.in_(events)), execution_options=options)
    db.execute(delete(Event).where(Event.id.in_(events)), execution_options=options)
    db.execute(delete(User).where(User.id.in_(users)), execution_options=options)
    db.commit()
print("Load test data deleted")

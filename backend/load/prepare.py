"""Create a new event and test users, and save their login tokens for k6."""
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Event, Seat, User
from app.security import create_token

USERS = int(sys.argv[1]) if len(sys.argv) > 1 else 500
ROWS, SEATS_PER_ROW = 5, 20

with SessionLocal() as db:
    emails = [f"load{n}@example.com" for n in range(USERS)]
    known = set(db.scalars(select(User.email).where(User.email.in_(emails))))
    # These users never log in with a password, so "x" is not a real hash
    db.add_all(
        User(name="Load tester", email=email, password_hash="x")
        for email in emails
        if email not in known
    )
    db.flush()
    user_ids = db.scalars(select(User.id).where(User.email.in_(emails))).all()

    event = Event(
        title="Load test",
        venue="Test hall",
        starts_at=datetime.now(timezone.utc) + timedelta(days=30),
        organiser_id=user_ids[0],
    )
    db.add(event)
    db.flush()
    db.add_all(
        Seat(event_id=event.id, row_label=chr(ord("A") + row), number=number)
        for row in range(ROWS)
        for number in range(1, SEATS_PER_ROW + 1)
    )
    db.commit()

    data = {"event_id": event.id, "tokens": [create_token(id) for id in user_ids]}

Path(__file__).with_name("data.json").write_text(json.dumps(data))
print(f"Event {data['event_id']}: {ROWS * SEATS_PER_ROW} seats, {USERS} users")

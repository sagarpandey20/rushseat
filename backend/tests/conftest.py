import os

import pytest
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

# Tests use their own database, so they never touch your real data.
# This must run before the app is imported.
load_dotenv()
main_url = make_url(os.environ["DATABASE_URL"])
test_url = main_url.set(database="rushseat_test")
os.environ["DATABASE_URL"] = test_url.render_as_string(hide_password=False)

from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402
from app.security import create_token  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def database():
    admin = create_engine(main_url, isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text("DROP DATABASE IF EXISTS rushseat_test"))
        connection.execute(text("CREATE DATABASE rushseat_test"))
    Base.metadata.create_all(engine)
    yield
    engine.dispose()
    with admin.connect() as connection:
        connection.execute(text("DROP DATABASE rushseat_test"))
    admin.dispose()


@pytest.fixture(autouse=True)
def empty_tables(database):
    names = ", ".join(table.name for table in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))


@pytest.fixture(scope="session")
def client(database):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def make_user():
    """Create a user and return the headers that log them in."""

    def make(name, role="attendee"):
        with SessionLocal() as session:
            user = User(
                name=name, email=f"{name}@example.com", password_hash="x", role=role
            )
            session.add(user)
            session.commit()
            return {"Authorization": f"Bearer {create_token(user.id)}"}

    return make


@pytest.fixture
def organiser(make_user):
    return make_user("organiser", role="organiser")


@pytest.fixture
def make_event(client, organiser):
    """Create an event and return its id and seat ids."""

    def make(rows=1, seats_per_row=1):
        response = client.post(
            "/events",
            headers=organiser,
            json={
                "title": "Test show",
                "venue": "Test hall",
                "starts_at": "2099-01-01T18:00:00Z",
                "rows": rows,
                "seats_per_row": seats_per_row,
            },
        )
        event_id = response.json()["id"]
        seats = client.get(f"/events/{event_id}/seats").json()
        return event_id, [seat["id"] for seat in seats]

    return make

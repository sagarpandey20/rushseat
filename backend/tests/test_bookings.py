import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.models import Booking
from tests.helpers import at_the_same_time, book


def test_only_one_of_20_users_gets_the_seat(client, make_user, make_event):
    _, [seat] = make_event()
    users = [make_user(f"user{n}") for n in range(20)]

    codes = at_the_same_time(
        [lambda u=u: client.post(f"/seats/{seat}/hold", headers=u) for u in users]
    )

    assert codes == [201] + [409] * 19


def test_confirming_10_times_makes_one_booking(client, make_user, make_event):
    _, [seat] = make_event()
    riya = make_user("riya")
    client.post(f"/seats/{seat}/hold", headers=riya)

    codes = at_the_same_time(
        [lambda: client.post(f"/seats/{seat}/confirm", headers=riya)] * 10
    )

    assert codes == [201] + [409] * 9
    assert len(client.get("/bookings/me", headers=riya).json()) == 1


def test_only_the_holder_can_confirm(client, make_user, make_event):
    _, [seat] = make_event()
    client.post(f"/seats/{seat}/hold", headers=make_user("riya"))
    response = client.post(f"/seats/{seat}/confirm", headers=make_user("aman"))
    assert response.status_code == 409


def test_expired_hold_goes_to_the_next_person(client, db, make_user, make_event):
    _, [seat] = make_event()
    riya, aman = make_user("riya"), make_user("aman")
    client.post(f"/seats/{seat}/hold", headers=riya)
    db.execute(text("UPDATE seats SET held_until = now() - interval '1 second'"))
    db.commit()

    assert client.post(f"/seats/{seat}/confirm", headers=riya).status_code == 409
    assert client.post(f"/seats/{seat}/hold", headers=aman).status_code == 201


def test_cannot_cancel_someone_elses_booking(client, make_user, make_event):
    _, [seat] = make_event()
    booking = book(client, seat, make_user("riya"))
    response = client.post(
        f"/bookings/{booking['id']}/cancel", headers=make_user("aman")
    )
    assert response.status_code == 404


def test_database_refuses_a_second_booking(client, db, make_user, make_event):
    _, [seat] = make_event()
    booking = book(client, seat, make_user("riya"))
    db.add(Booking(seat_id=seat, user_id=booking["user_id"]))
    with pytest.raises(IntegrityError):
        db.commit()

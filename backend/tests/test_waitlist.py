from tests.helpers import at_the_same_time, book


def test_cancelled_seat_goes_to_the_first_in_line(client, make_user, make_event):
    event, [seat] = make_event()
    riya, aman, zoya = make_user("riya"), make_user("aman"), make_user("zoya")
    booking = book(client, seat, riya)
    client.post(f"/events/{event}/waitlist", headers=aman)
    client.post(f"/events/{event}/waitlist", headers=zoya)

    client.post(f"/bookings/{booking['id']}/cancel", headers=riya)

    mine = client.get(f"/events/{event}/waitlist/me", headers=aman).json()
    assert mine["status"] == "offered"
    assert client.post(f"/seats/{seat}/hold", headers=zoya).status_code == 409
    assert client.post(f"/seats/{seat}/confirm", headers=aman).status_code == 201


def test_cannot_join_while_seats_are_free(client, make_user, make_event):
    event, _ = make_event()
    response = client.post(f"/events/{event}/waitlist", headers=make_user("riya"))
    assert response.status_code == 409


def test_joining_and_cancelling_together_skips_nobody(client, make_user, make_event):
    riya, aman = make_user("riya"), make_user("aman")
    for _ in range(15):
        event, [seat] = make_event()
        booking = book(client, seat, riya)

        at_the_same_time(
            [
                lambda: client.post(f"/bookings/{booking['id']}/cancel", headers=riya),
                lambda: client.post(f"/events/{event}/waitlist", headers=aman),
            ]
        )

        # Never leave Aman waiting while the seat is free
        entry = client.get(f"/events/{event}/waitlist/me", headers=aman)
        is_waiting = entry.status_code == 200 and entry.json()["status"] == "waiting"
        status = client.get(f"/events/{event}/seats").json()[0]["status"]
        assert not (is_waiting and status == "free")

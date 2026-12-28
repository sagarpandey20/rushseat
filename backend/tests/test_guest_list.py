from tests.helpers import book


def test_guest_list_shows_only_confirmed_bookings(
    client, organiser, make_user, make_event
):
    event, [first, second] = make_event(seats_per_row=2)
    riya, aman = make_user("riya"), make_user("aman")
    book(client, first, riya)
    cancelled = book(client, second, aman)
    client.post(f"/bookings/{cancelled['id']}/cancel", headers=aman)

    guests = client.get(f"/organiser/events/{event}/guests", headers=organiser).json()

    assert [(g["name"], g["row_label"], g["number"]) for g in guests] == [
        ("riya", "A", 1)
    ]


def test_guest_list_is_private(client, make_user, make_event):
    event, _ = make_event()
    url = f"/organiser/events/{event}/guests"
    other = make_user("other", role="organiser")

    assert client.get(url).status_code == 401
    assert client.get(url, headers=make_user("riya")).status_code == 403
    assert client.get(url, headers=other).status_code == 404

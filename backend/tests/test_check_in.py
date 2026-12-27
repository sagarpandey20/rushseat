from tests.helpers import at_the_same_time, book


def test_ticket_works_once(client, organiser, make_user, make_event):
    event, [seat] = make_event()
    code = book(client, seat, make_user("riya"))["ticket_code"]

    codes = at_the_same_time(
        [
            lambda: client.post(
                f"/organiser/events/{event}/check-in",
                headers=organiser,
                json={"ticket_code": code},
            )
        ]
        * 10
    )

    assert codes == [200] + [409] * 9


def test_other_organisers_cannot_check_in(client, make_user, make_event):
    event, [seat] = make_event()
    code = book(client, seat, make_user("riya"))["ticket_code"]
    response = client.post(
        f"/organiser/events/{event}/check-in",
        headers=make_user("someone", role="organiser"),
        json={"ticket_code": code},
    )
    assert response.status_code == 404

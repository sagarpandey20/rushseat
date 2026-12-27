import sys

import httpx

API = "http://localhost:8000"
event_id = int(sys.argv[1])


def login(number):
    response = httpx.post(
        f"{API}/auth/login",
        data={
            "username": f"racer{number}@example.com",
            "password": "race-test-123",
        },
    )
    response.raise_for_status()
    token = response.json()["access_token"]
    return httpx.Client(
        base_url=API, headers={"Authorization": f"Bearer {token}"}
    )


def show(label, response):
    print(f"{label}: {response.status_code} {response.text}")
    return response


racer1, racer2, racer3, racer4 = [login(number) for number in range(1, 5)]
seats = racer1.get(f"/events/{event_id}/seats").json()
if len(seats) != 1 or seats[0]["status"] != "free":
    sys.exit("Use a new event with 1 row and 1 seat per row")
seat_id = seats[0]["id"]

show("Racer 2 joins too early", racer2.post(f"/events/{event_id}/waitlist"))
racer1.post(f"/seats/{seat_id}/hold")
booking = show("Racer 1 books the seat", racer1.post(f"/seats/{seat_id}/confirm"))
show("Racer 2 joins", racer2.post(f"/events/{event_id}/waitlist"))
show("Racer 3 joins", racer3.post(f"/events/{event_id}/waitlist"))
show("Racer 2 joins again", racer2.post(f"/events/{event_id}/waitlist"))
show("Racer 1 cancels", racer1.post(f"/bookings/{booking.json()['id']}/cancel"))
show("Racer 4 tries to jump in", racer4.post(f"/seats/{seat_id}/hold"))
show("Racer 2 checks", racer2.get(f"/events/{event_id}/waitlist/me"))
show("Racer 3 checks", racer3.get(f"/events/{event_id}/waitlist/me"))
show("Racer 2 confirms", racer2.post(f"/seats/{seat_id}/confirm"))
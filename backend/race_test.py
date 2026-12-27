import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import httpx

API = "http://localhost:8000"
USERS = 20
PASSWORD = "race-test-123"

seat_id = int(sys.argv[1])
start_line = Barrier(USERS)


def get_token(number):
    email = f"racer{number}@example.com"
    httpx.post(
        f"{API}/auth/signup",
        json={"name": f"Racer {number}", "email": email, "password": PASSWORD},
    )
    response = httpx.post(
        f"{API}/auth/login", data={"username": email, "password": PASSWORD}
    )
    response.raise_for_status()
    return response.json()["access_token"]


def book(token):
    with httpx.Client(timeout=30) as client:
        client.get(f"{API}/health")
        start_line.wait()
        response = client.post(
            f"{API}/seats/{seat_id}/book",
            headers={"Authorization": f"Bearer {token}"},
        )
        return response.status_code


print(f"Logging in {USERS} users...")
tokens = [get_token(number) for number in range(1, USERS + 1)]

print(f"All {USERS} users are booking seat {seat_id} now...")
with ThreadPoolExecutor(max_workers=USERS) as pool:
    results = Counter(pool.map(book, tokens))

print(f"Booked (201):   {results[201]}")
print(f"Rejected (409): {results[409]}")
other = {code: count for code, count in results.items() if code not in (201, 409)}
if other:
    print(f"Other responses: {other}")
print("DOUBLE BOOKING!" if results[201] > 1 else "No double booking this time")
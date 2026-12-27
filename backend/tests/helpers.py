from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


def at_the_same_time(actions):
    """Run every action together and return the sorted status codes."""
    start_line = Barrier(len(actions))

    def run(action):
        start_line.wait()
        return action().status_code

    with ThreadPoolExecutor(len(actions)) as pool:
        return sorted(pool.map(run, actions))


def book(client, seat_id, user):
    client.post(f"/seats/{seat_id}/hold", headers=user)
    return client.post(f"/seats/{seat_id}/confirm", headers=user).json()

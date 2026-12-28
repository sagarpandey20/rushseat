# RushSeat

Seat booking for live events that never sells the same seat twice, even when hundreds of people click at once.

**Live app:** [https://rushseat.vercel.app](https://rushseat.vercel.app) (free hosting, so the first visit can take about a minute)

![Choosing a seat in RushSeat](docs/hall.png)

## What it does

- **Attendees** choose a seat on a live map, hold it for 5 minutes, confirm it and get a QR ticket.
- **When a show is full**, they can join a waitlist. A cancelled seat is offered to the first person in line for 15 minutes.
- **Organisers** create events, see who booked each seat and check guests in at the door by scanning tickets. Each ticket works once.

## Two problems I found and fixed

### 1. Double booking

My first version checked that a seat was free, then booked it. With 20 users booking the same seat together, several of them got it.

The check and the update are now one atomic SQL statement, so only one request can succeed:

```sql
UPDATE seats SET status = 'held', held_by = :user, held_until = now() + interval '5 minutes'
WHERE id = :seat
  AND (status = 'free' OR (status = 'held' AND held_until <= now()));
```

A partial unique index allows only one confirmed booking per seat, as a second layer of protection.

### 2. A deadlock under load

With 500 users arriving at once, the app froze. Requests holding a database connection were waiting for a worker thread, while the worker threads were waiting for a connection.

A semaphore now limits how many requests run at once to the number of database connections. The rest wait in line.

| 500 users, 100 seats | Before | After |
|---|---|---|
| Result | Froze, connection timeouts | All users finished in 3.2 seconds |
| Seats booked | Not completed| 100 of 100 |
| Double bookings | n/a | 0 |

Measured with k6 on a MacBook, with the app and database running locally.

## How it works

```
React (Vercel)  ->  FastAPI (Render)  ->  PostgreSQL (Neon)
```

| Decision | Reason |
|---|---|
| Rules live in the database, not in Python locks | They still hold if the app runs on several servers |
| Holds store an expiry time | They expire by themselves, with no background job |
| Joining the waitlist and cancelling lock the event row | Nobody is left waiting while a seat is free |
| The seat map polls every 3 seconds | Simpler than WebSockets, and the database still prevents double bookings |

## Run it locally

You need Docker, Python 3.10 or newer, and Node.js.

```bash
docker compose up -d

cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env        # then set your own JWT_SECRET
python -m app.create_tables
uvicorn app.main:app --reload
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

New accounts are attendees. To make one an organiser:

```sql
UPDATE users SET role = 'organiser' WHERE email = 'you@example.com';
```

## Tests

```bash
cd backend
pytest                      # 18 tests, using a separate database

python -m load.prepare      # 500 users and 100 seats
docker run --rm -i -v "$PWD/load:/load" grafana/k6 run -e API=http://host.docker.internal:8000 /load/rush.js
python -m load.verify       # checks the database for double bookings
python -m load.cleanup
```

The tests cover 20 users going for one seat, repeated confirms, expired holds, waitlist races and tickets being scanned twice. They run on GitHub Actions after every push.

## Known limitations

- One user can hold many seats at once. A limit per user would be the next step.
- If someone ignores a waitlist offer, the seat opens to everyone instead of the next person in line.
- Waitlist offers appear only in the app, because it doesn't send emails.
- Check-in needs an internet connection.

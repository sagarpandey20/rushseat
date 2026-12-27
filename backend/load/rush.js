// Everyone arrives at once and tries to book one seat each
import http from 'k6/http'
import { check, sleep } from 'k6'
import { Counter } from 'k6/metrics'

const API = __ENV.API || 'http://localhost:8000'
const data = JSON.parse(open('./data.json'))

const booked = new Counter('seats_booked')
const conflicts = new Counter('seat_conflicts')
const soldOut = new Counter('users_sold_out')
const failures = new Counter('unexpected_errors')

export const options = {
  scenarios: {
    rush: {
      executor: 'per-vu-iterations',
      vus: data.tokens.length,
      iterations: 1,
      maxDuration: '3m',
    },
  },
  thresholds: {
    unexpected_errors: ['count==0'],
    seats_booked: ['count==100'],
  },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'max'],
}

function send(method, path, params, expected) {
  const response = http.request(method, API + path, null, {
    ...params,
    responseCallback: http.expectedStatuses(...expected),
  })
  if (!expected.includes(response.status)) failures.add(1)
  return response
}

export default function () {
  const headers = { Authorization: `Bearer ${data.tokens[__VU - 1]}` }

  while (true) {
    const list = send(
      'GET',
      `/events/${data.event_id}/seats`,
      { headers, tags: { name: 'list seats' } },
      [200],
    )
    if (list.status !== 200) return

    const seats = list.json()
    const free = seats.filter((seat) => seat.status === 'free')
    if (free.length === 0) {
      soldOut.add(1)
      return
    }

    const seat = free[Math.floor(Math.random() * free.length)]
    const hold = send(
      'POST',
      `/seats/${seat.id}/hold`,
      { headers, tags: { name: 'hold seat' } },
      [201, 409],
    )
    if (hold.status === 201) {
      const confirm = send(
        'POST',
        `/seats/${seat.id}/confirm`,
        { headers, tags: { name: 'confirm seat' } },
        [201],
      )
      if (check(confirm, { 'booking confirmed': (r) => r.status === 201 })) {
        booked.add(1)
      }
      return
    }
    if (hold.status !== 409) return

    // Someone else was faster, so look again and pick another seat
    conflicts.add(1)
    sleep(0.1)
  }
}

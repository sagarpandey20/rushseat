import { useCallback, useEffect, useState } from 'react'
import { api, formatDate } from './api'
import CheckIn from './CheckIn'
import GuestList from './GuestList'
import './organiser.css'

export default function OrganiserPage() {
  const [events, setEvents] = useState(null)
  const [checkingIn, setCheckingIn] = useState(null)
  const [viewingGuests, setViewingGuests] = useState(null)
  const [size, setSize] = useState({ rows: 5, seats: 10 })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(
    () =>
      api('/organiser/events')
        .then(setEvents)
        .catch((err) => setError(err.message)),
    [],
  )

  useEffect(() => {
    load()
  }, [load])

  async function createEvent(submitEvent) {
    submitEvent.preventDefault()
    setError('')
    setMessage('')
    const form = submitEvent.target
    const values = Object.fromEntries(new FormData(form))
    try {
      const event = await api('/events', {
        method: 'POST',
        json: {
          title: values.title,
          venue: values.venue,
          // Send the time with its time zone
          starts_at: new Date(values.starts_at).toISOString(),
          rows: Number(values.rows),
          seats_per_row: Number(values.seats),
        },
      })
      setMessage(`${event.title} is open for booking.`)
      form.reset()
      setSize({ rows: 5, seats: 10 })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  if (checkingIn) {
    return (
      <CheckIn
        event={checkingIn}
        onBack={() => {
          setCheckingIn(null)
          load()
        }}
      />
    )
  }

  if (viewingGuests) {
    return (
      <GuestList event={viewingGuests} onBack={() => setViewingGuests(null)} />
    )
  }

  return (
    <main className="page">
      <h1>Your events</h1>
      {events?.length === 0 && <p>You haven't created an event yet.</p>}
      {events?.length > 0 && (
        <ul className="organiser-list">
          {events.map((event) => (
            <li key={event.id}>
              <div>
                <h2>{event.title}</h2>
                <p>{event.venue}, {formatDate(event.starts_at)}</p>
                <p>
                  {event.booked} of {event.seats_total} booked, {event.checked_in} checked in
                </p>
              </div>
              <div className="organiser-actions">
                <button className="button" onClick={() => setViewingGuests(event)}>
                  Guest list
                </button>
                <button className="button" onClick={() => setCheckingIn(event)}>
                  Check in guests
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="event-form" onSubmit={createEvent}>
        <h2>Create an event</h2>
        <label className="full">
          Title
          <input name="title" required maxLength={200} />
        </label>
        <label>
          Venue
          <input name="venue" required maxLength={200} />
        </label>
        <label>
          Date and time
          <input name="starts_at" type="datetime-local" required />
        </label>
        <label>
          Rows, up to 26
          <input
            name="rows"
            type="number"
            min={1}
            max={26}
            required
            value={size.rows}
            onChange={(e) => setSize({ ...size, rows: e.target.value })}
          />
        </label>
        <label>
          Seats in each row, up to 50
          <input
            name="seats"
            type="number"
            min={1}
            max={50}
            required
            value={size.seats}
            onChange={(e) => setSize({ ...size, seats: e.target.value })}
          />
        </label>
        <p className="full">{size.rows * size.seats} seats in total</p>
        {error && <p role="alert" className="error full">{error}</p>}
        {message && <p role="status" className="full"><strong>{message}</strong></p>}
        <button className="button primary">Create event</button>
      </form>
    </main>
  )
}

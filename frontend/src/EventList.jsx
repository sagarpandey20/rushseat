import { useEffect, useState } from 'react'
import { api, formatDate } from './api'
import Chair from './Chair'
import Ticket from './Ticket'

const colours = ['wine', 'forest', 'slate']

export default function EventList({ onChoose }) {
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/events')
      .then(setEvents)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <main className="page">
      <h1>Choose a show</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {events?.length === 0 && (
        <div className="empty">
          <Chair state="booked" />
          <p>No shows are open for booking yet.</p>
        </div>
      )}
      <ul className="event-list">
        {events?.map((event, index) => {
          const date = new Date(event.starts_at)
          const share = event.seats_free / event.seats_total
          const open = event.seats_free ? Math.max(1, Math.round(share * 8)) : 0
          return (
            <li key={event.id}>
              <Ticket
                colour={colours[index % colours.length]}
                stub={
                  <>
                    <span className="big">{date.getDate()}</span>
                    <span>{date.toLocaleString(undefined, { month: 'short' })}</span>
                  </>
                }
              >
                <div className="grow">
                  <h2>{event.title}</h2>
                  <p>{event.venue}, {formatDate(event.starts_at)}</p>
                  <div className="mini-row">
                    {Array.from({ length: 8 }, (_, i) => (
                      <Chair key={i} state={i < open ? 'free' : 'booked'} />
                    ))}
                  </div>
                  <p>
                    {event.seats_free
                      ? `${event.seats_free} of ${event.seats_total} free`
                      : 'Fully booked, waitlist open'}
                  </p>
                </div>
                <button className="button primary" onClick={() => onChoose(event)}>
                  {event.seats_free ? 'Choose a seat' : 'View waitlist'}
                </button>
              </Ticket>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

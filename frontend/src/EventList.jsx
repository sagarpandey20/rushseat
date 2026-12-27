import { useEffect, useRef, useState } from 'react'
import { api, formatDate } from './api'
import Chair from './Chair'
import Ticket from './Ticket'
import { useGaze } from './effects'

const colours = ['butter', 'mint', 'pink']

export default function EventList({ onChoose }) {
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')
  const listRef = useRef(null)
  useGaze(listRef)

  useEffect(() => {
    api('/events')
      .then(setEvents)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <main className="page" ref={listRef}>
      <h1>Pick a show, then poke a seat</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {events?.length === 0 && (
        <div className="empty">
          <Chair mood="asleep" />
          <p>No shows are open for booking yet.</p>
        </div>
      )}
      <ul className="event-list">
        {events?.map((event, index) => {
          const date = new Date(event.starts_at)
          const share = event.seats_free / event.seats_total
          const awake = event.seats_free ? Math.max(1, Math.round(share * 8)) : 0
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
                      <Chair key={i} mood={i < awake ? 'awake' : 'asleep'} />
                    ))}
                  </div>
                  <p>
                    {event.seats_free
                      ? `${event.seats_free} of ${event.seats_total} free`
                      : 'Full, but the waitlist is open'}
                  </p>
                </div>
                <button className="button primary" onClick={() => onChoose(event)}>
                  {event.seats_free ? 'Choose a seat' : 'See waitlist'}
                </button>
              </Ticket>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

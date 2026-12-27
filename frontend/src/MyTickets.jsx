import { useCallback, useEffect, useRef, useState } from 'react'
import { api, formatDate } from './api'
import Chair from './Chair'
import Ticket from './Ticket'
import { play } from './effects'

export default function MyTickets({ onBrowse }) {
  const [tickets, setTickets] = useState(null)
  const [cancelling, setCancelling] = useState(null)
  const [error, setError] = useState('')
  const dialogRef = useRef(null)

  const load = useCallback(
    () =>
      api('/bookings/me')
        .then(setTickets)
        .catch((err) => setError(err.message)),
    [],
  )

  useEffect(() => {
    load()
  }, [load])

  function askToCancel(ticket) {
    setCancelling(ticket)
    dialogRef.current.showModal()
  }

  async function cancel() {
    dialogRef.current.close()
    setError('')
    try {
      await api(`/bookings/${cancelling.id}/cancel`, { method: 'POST' })
      play('release')
    } catch (err) {
      setError(err.message)
    }
    await load()
  }

  const active = tickets?.filter((ticket) => ticket.status === 'confirmed')
  const seatName = cancelling && `${cancelling.row_label}${cancelling.number}`

  return (
    <main className="page">
      <h1>My tickets</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {active?.length === 0 && (
        <div className="empty">
          <Chair />
          <p>You haven't booked a seat yet.</p>
          <button className="button primary" onClick={onBrowse}>Find a show</button>
        </div>
      )}
      <ul className="event-list">
        {active?.map((ticket) => (
          <li key={ticket.id}>
            <Ticket
              stub={<span className="big">{ticket.row_label}{ticket.number}</span>}
            >
              <div className="grow">
                <h2>{ticket.title}</h2>
                <p>{ticket.venue}, {formatDate(ticket.starts_at)}</p>
              </div>
              <button className="button" onClick={() => askToCancel(ticket)}>
                Cancel booking
              </button>
            </Ticket>
          </li>
        ))}
      </ul>

      <dialog ref={dialogRef} aria-labelledby="cancel-title">
        <h2 id="cancel-title">Give up seat {seatName}?</h2>
        <p>It will be offered to the next person on the waitlist. You can't undo this.</p>
        <div className="actions">
          <button className="button" onClick={() => dialogRef.current.close()}>
            Keep my seat
          </button>
          <button className="button primary" onClick={cancel}>
            Cancel booking
          </button>
        </div>
      </dialog>
    </main>
  )
}

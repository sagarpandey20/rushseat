import { useEffect, useState } from 'react'
import { api } from './api'

export default function GuestList({ event, onBack }) {
  const [guests, setGuests] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/organiser/events/${event.id}/guests`)
      .then(setGuests)
      .catch((err) => setError(err.message))
  }, [event.id])

  const text = search.trim().toLowerCase()
  const shown = guests?.filter(
    (guest) =>
      guest.name.toLowerCase().includes(text) ||
      `${guest.row_label}${guest.number}`.toLowerCase() === text,
  )
  const checkedIn = guests?.filter((guest) => guest.checked_in_at).length

  return (
    <main className="page guest-list">
      <button className="link" onClick={onBack}>Back to your events</button>
      <h1>Guest list</h1>
      <p>{event.title}</p>
      {error && <p role="alert" className="error">{error}</p>}
      {guests?.length === 0 && <p className="guest-note">Nobody has booked yet.</p>}

      {guests?.length > 0 && (
        <>
          <p className="guest-note">
            {guests.length} booked, {checkedIn} checked in
          </p>
          <label>
            Find a name or seat
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <table>
            <thead>
              <tr>
                <th scope="col">Seat</th>
                <th scope="col">Name</th>
                <th scope="col">Checked in</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((guest) => (
                <tr key={guest.booking_id}>
                  <td>{guest.row_label}{guest.number}</td>
                  <td>{guest.name}</td>
                  <td>
                    {guest.checked_in_at
                      ? new Date(guest.checked_in_at).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : 'Not yet'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="guest-note">No guest matches that.</p>}
        </>
      )}
    </main>
  )
}

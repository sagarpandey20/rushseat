import { useCallback, useEffect, useRef, useState } from 'react'
import { api, formatDate } from './api'
import Chair from './Chair'
import HoldTicket from './HoldTicket'
import SeatMap from './SeatMap'
import Ticket from './Ticket'
import { confetti, flop, hopWave, play, shake, useGaze } from './effects'

const seatName = (seat) => `${seat.row_label}${seat.number}`

export default function EventPage({ event, onBack, onSeeTickets }) {
  const [seats, setSeats] = useState([])
  const [holds, setHolds] = useState([])
  const [waitlist, setWaitlist] = useState(null)
  const [message, setMessage] = useState('')
  const [booked, setBooked] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  const roomRef = useRef(null)
  const previousSeats = useRef([])
  const latestRequest = useRef(0)
  useGaze(roomRef)

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current
    try {
      const [newSeats, newHolds] = await Promise.all([
        api(`/events/${event.id}/seats`),
        api('/holds/me'),
      ])
      const isFull = newSeats.every((seat) => seat.status !== 'free')
      const newWaitlist = isFull
        ? await api(`/events/${event.id}/waitlist/me`).catch(() => null)
        : null

      // Ignore this answer if a newer request has already started
      if (request !== latestRequest.current) return

      // Did someone else just take a seat?
      const before = new Map(previousSeats.current.map((s) => [s.id, s.status]))
      const mine = new Set(newHolds.map((hold) => hold.seat_id))
      const taken = newSeats.filter(
        (s) => before.get(s.id) === 'free' && s.status !== 'free' && !mine.has(s.id),
      )
      if (taken.length) {
        const names = taken.slice(0, 3).map(seatName).join(', ')
        const more = taken.length > 3 ? ` and ${taken.length - 3} more` : ''
        setMessage(`${names}${more} just got snapped up.`)
        taken.forEach((s) => flop(document.getElementById(`seat-${s.id}`)))
      }

      previousSeats.current = newSeats
      setSeats(newSeats)
      setHolds(newHolds)
      setWaitlist(newWaitlist)
    } catch (err) {
      if (request === latestRequest.current) setMessage(err.message)
    }
  }, [event.id])

  // Check for changes every 3 seconds
  useEffect(() => {
    const firstLoad = setTimeout(refresh, 0)
    const timer = setInterval(refresh, 3000)
    return () => {
      clearTimeout(firstLoad)
      clearInterval(timer)
    }
  }, [refresh])

  // Sends one action to the server, then reloads the seats
  async function run(path, method) {
    setMessage('')
    setIsBusy(true)
    let worked = true
    try {
      await api(path, { method })
    } catch (err) {
      worked = false
      setMessage(err.message)
      play('nope')
    }
    await refresh()
    setIsBusy(false)
    return worked
  }

  async function pick(seat, look, element) {
    if (isBusy || look === 'mine') return
    if (look !== 'free') {
      shake(element)
      play('nope')
      setMessage(
        look === 'held'
          ? `Someone's hat is on ${seatName(seat)}. It may come free soon.`
          : `${seatName(seat)} is booked. Let it sleep.`,
      )
      return
    }
    setBooked(null)
    if (await run(`/seats/${seat.id}/hold`, 'POST')) {
      play('boing')
      hopWave(roomRef.current, element, { reach: 3 })
    } else {
      shake(element)
    }
  }

  async function confirm(seat) {
    if (await run(`/seats/${seat.id}/confirm`, 'POST')) {
      const element = document.getElementById(`seat-${seat.id}`)
      setBooked(seat)
      play('tada')
      hopWave(roomRef.current, element, { height: 22 })
      confetti(element)
    }
  }

  async function release(seat) {
    if (await run(`/seats/${seat.id}/hold`, 'DELETE')) play('release')
  }

  function moveSpotlight(pointer) {
    const box = roomRef.current.getBoundingClientRect()
    roomRef.current.style.setProperty('--light-x', `${pointer.clientX - box.x}px`)
    roomRef.current.style.setProperty('--light-y', `${pointer.clientY - box.y}px`)
  }

  const myHolds = seats
    .map((seat) => ({ seat, hold: holds.find((h) => h.seat_id === seat.id) }))
    .filter(({ hold }) => hold)
  const freeCount = seats.filter((seat) => seat.status === 'free').length
  const isFull = seats.length > 0 && freeCount === 0

  return (
    <main
      className="hall"
      ref={roomRef}
      onPointerMove={moveSpotlight}
      onPointerDown={moveSpotlight}
    >
      <button className="link back" onClick={onBack}>Back to all shows</button>

      <header className="stage">
        <h1>{event.title}</h1>
        <p>{event.venue}, {formatDate(event.starts_at)}</p>
      </header>

      <p className="status" role="status">
        {message ||
          (seats.length === 0
            ? 'Waking up the seats'
            : isFull
              ? 'Every seat is taken right now.'
              : `${freeCount} ${freeCount === 1 ? 'seat is' : 'seats are'} awake. Poke one to save it.`)}
      </p>

      <SeatMap seats={seats} holds={holds} onPick={pick} />

      <ul className="legend">
        <li><Chair mood="awake" /> Free</li>
        <li><Chair mood="happy" /> Yours</li>
        <li><Chair mood="saved" /> Held</li>
        <li><Chair mood="asleep" /> Booked</li>
      </ul>

      <div className="dock">
        {booked && (
          <Ticket
            className="printed stamped"
            colour="mint"
            stub={<span className="big">{seatName(booked)}</span>}
          >
            <p className="grow"><strong>Booked! {seatName(booked)} can't wait to meet you.</strong></p>
            <button className="button" onClick={() => setBooked(null)}>
              Keep browsing
            </button>
            <button className="button primary" onClick={onSeeTickets}>
              See my tickets
            </button>
          </Ticket>
        )}

        {myHolds.map(({ seat, hold }) => (
          <HoldTicket
            key={seat.id}
            seat={seat}
            until={hold.held_until}
            isBusy={isBusy}
            onRelease={() => release(seat)}
            onConfirm={() => confirm(seat)}
          />
        ))}

        {isFull && myHolds.length === 0 && !booked && (
          <div className="waitlist">
            {waitlist?.status === 'waiting' ? (
              <>
                <div className="queue" aria-hidden="true">
                  {Array.from({ length: Math.min(waitlist.position, 8) }, (_, i) => (
                    <Chair
                      key={i}
                      mood={i === Math.min(waitlist.position, 8) - 1 ? 'happy' : 'awake'}
                    />
                  ))}
                </div>
                <p className="grow">
                  <strong>You're number {waitlist.position} in line.</strong>
                  <br />
                  Keep this page open. If a booking is cancelled on your turn,
                  you'll have 15 minutes to confirm it.
                </p>
                <button
                  className="button"
                  disabled={isBusy}
                  onClick={() => run(`/events/${event.id}/waitlist/me`, 'DELETE')}
                >
                  Leave waitlist
                </button>
              </>
            ) : (
              <>
                <p className="grow">
                  <strong>Full house.</strong> Join the line and the next
                  cancelled seat could be yours.
                </p>
                <button
                  className="button primary"
                  disabled={isBusy}
                  onClick={() => run(`/events/${event.id}/waitlist`, 'POST')}
                >
                  Join waitlist
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

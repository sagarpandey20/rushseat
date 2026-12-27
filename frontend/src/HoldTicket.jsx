import { useEffect, useState } from 'react'
import SeatView from './SeatView'
import Ticket from './Ticket'

// Normal holds last 5 minutes and waitlist offers last 15
function useCountdown(until) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((new Date(until) - now) / 1000))
  return { seconds, total: seconds > 300 ? 900 : 300 }
}

export default function HoldTicket({ seat, view, until, isBusy, onRelease, onConfirm }) {
  const { seconds, total } = useCountdown(until)
  const isHurrying = seconds <= 60
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <Ticket
      className={`printed ${isHurrying ? 'hurry' : ''}`}
      stub={<span className="big">{seat.row_label}{seat.number}</span>}
    >
      <SeatView {...view} />
      <div className="grow">
        <p>
          <strong>Held for you, <span className="clock">{clock}</span> left</strong>
        </p>
        <div className="fuse" aria-hidden="true">
          <span style={{ width: `${(seconds / total) * 100}%` }} />
        </div>
        {isHurrying && <p>Confirm now to keep this seat.</p>}
      </div>
      <button className="button" disabled={isBusy} onClick={onRelease}>
        Release seat
      </button>
      <button className="button primary" disabled={isBusy} onClick={onConfirm}>
        Confirm booking
      </button>
    </Ticket>
  )
}

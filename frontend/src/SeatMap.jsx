import { useMemo } from 'react'
import Chair from './Chair'

const moods = { free: 'awake', held: 'saved', booked: 'asleep', mine: 'happy' }
const words = {
  free: 'free',
  held: 'held by someone else',
  booked: 'booked',
  mine: 'held by you',
}

const steps = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
}

// Arrow keys move between seats
function moveFocus(event) {
  const step = steps[event.key]
  const seat = event.target.closest('.seat')
  if (!step || !seat) return
  event.preventDefault()
  const row = Number(seat.dataset.row) + step[0]
  const col = Number(seat.dataset.col) + step[1]
  event.currentTarget
    .querySelector(`[data-row="${row}"][data-col="${col}"]`)
    ?.focus()
}

export default function SeatMap({ seats, holds, onPick }) {
  const rows = useMemo(() => {
    const grouped = new Map()
    for (const seat of seats) {
      if (!grouped.has(seat.row_label)) grouped.set(seat.row_label, [])
      grouped.get(seat.row_label).push(seat)
    }
    return [...grouped]
  }, [seats])

  const columns = rows[0]?.[1].length ?? 1
  const middle = (columns - 1) / 2

  return (
    <div className="seat-scroll">
      <div className="seat-map" style={{ '--cols': columns }} onKeyDown={moveFocus}>
        {rows.map(([label, rowSeats], rowIndex) => (
          <div
            key={label}
            className="seat-row"
            role="group"
            aria-label={`Row ${label}`}
            style={{ '--depth': rows.length > 1 ? rowIndex / (rows.length - 1) : 1 }}
          >
            <span className="row-label" aria-hidden="true">{label}</span>
            {rowSeats.map((seat, col) => {
              const isMine = holds.some((hold) => hold.seat_id === seat.id)
              const look = isMine ? 'mine' : seat.status
              const curve = middle ? ((col - middle) / middle) ** 2 : 0
              return (
                <button
                  key={seat.id}
                  id={`seat-${seat.id}`}
                  className={`seat ${look}`}
                  data-row={rowIndex}
                  data-col={col}
                  aria-disabled={look !== 'free'}
                  aria-label={`Seat ${label}${seat.number}, ${words[look]}`}
                  style={{ '--curve': curve, '--blink': `${(seat.id * 1.7) % 9}s` }}
                  onClick={(event) => onPick(seat, look, event.currentTarget)}
                >
                  <Chair mood={moods[look]} label={seat.number} />
                </button>
              )
            })}
            <span className="row-label" aria-hidden="true">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

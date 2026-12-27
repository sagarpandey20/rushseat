// A rough picture of the stage from one seat.
// side: -1 is far left, 1 is far right. depth: 0 is front row, 1 is back row.
export default function SeatView({ side, depth }) {
  const width = 132 - 62 * depth
  const height = width * 0.46
  const centre = 80 - side * 20
  const left = centre - width / 2
  const right = centre + width / 2
  const middle = 38

  // The nearer end of the stage looks taller
  const leftHalf = (height / 2) * (1 - side * 0.22)
  const rightHalf = (height / 2) * (1 + side * 0.22)
  const drape = width * 0.14

  // More rows of heads in front of you as you sit further back
  const rowsAhead = Math.round(depth * 3)

  return (
    <svg className="seat-view" viewBox="0 0 160 90" role="img" aria-label="Approximate view of the stage from this seat">
      <rect className="room" width="160" height="90" />
      <polygon
        className="scene"
        points={`${left},${middle - leftHalf} ${right},${middle - rightHalf} ${right},${middle + rightHalf} ${left},${middle + leftHalf}`}
      />
      <polygon
        className="beam"
        points={`${centre - width * 0.04},${middle - height * 0.5} ${centre + width * 0.04},${middle - height * 0.5} ${centre + width * 0.22},${middle + height * 0.42} ${centre - width * 0.22},${middle + height * 0.42}`}
      />
      <polygon
        className="cloth"
        points={`${left},${middle - leftHalf} ${left + drape},${middle - leftHalf} ${left + drape * 0.7},${middle + leftHalf} ${left},${middle + leftHalf}`}
      />
      <polygon
        className="cloth"
        points={`${right},${middle - rightHalf} ${right - drape},${middle - rightHalf} ${right - drape * 0.7},${middle + rightHalf} ${right},${middle + rightHalf}`}
      />
      {Array.from({ length: rowsAhead }, (_, row) => {
        const size = 4.5 + row * 2.2
        const gap = size * 3.1
        return Array.from({ length: Math.ceil(170 / gap) }, (_, i) => (
          <circle
            key={`${row}-${i}`}
            className={`head row-${row}`}
            cx={i * gap + (row % 2) * (gap / 2)}
            cy={67 + row * 9}
            r={size}
          />
        ))
      })}
    </svg>
  )
}

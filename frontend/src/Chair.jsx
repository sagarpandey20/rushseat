// One theatre seat. Its state is free, held, booked or mine.
export default function Chair({ state = 'free', label }) {
  return (
    <svg className={`chair ${state}`} viewBox="0 0 48 52" aria-hidden="true">
      <path className="shadow" d="M7 48h34" />
      <path className="back" d="M9 38V15q0-11 15-11t15 11v23z" />
      <path className="seam" d="M13 34V16q0-8 11-8t11 8v18" />
      <rect className="cushion" x="9" y="33" width="30" height="11" rx="4" />
      <rect className="arm" x="4" y="25" width="6" height="22" rx="3" />
      <rect className="arm" x="38" y="25" width="6" height="22" rx="3" />

      {state === 'held' && (
        <g className="tag">
          <path d="M24 4v7" />
          <rect x="15" y="11" width="18" height="12" rx="1.5" />
          <path d="M19 15.5h10M19 18.5h6" />
        </g>
      )}
      {state === 'booked' && (
        <g className="person">
          <circle cx="24" cy="13" r="7.5" />
          <path d="M11 36v-5q0-9 13-9t13 9v5z" />
        </g>
      )}
      {label && state !== 'booked' && (
        <text x="24" y={state === 'held' ? 31 : 25} textAnchor="middle">
          {label}
        </text>
      )}
    </svg>
  )
}

// One little chair. Its mood is awake, saved, asleep or happy.
export default function Chair({ mood = 'awake', label }) {
  return (
    <svg className={`chair ${mood}`} viewBox="0 0 48 54" aria-hidden="true">
      <path className="leg" d="M13 46v6M35 46v6" />
      <rect className="back" x="6" y="3" width="36" height="38" rx="14" />
      <rect className="arm" x="1" y="24" width="10" height="23" rx="5" />
      <rect className="arm" x="37" y="24" width="10" height="23" rx="5" />
      <rect className="cushion" x="8" y="31" width="32" height="16" rx="6" />

      {mood === 'awake' && (
        <>
          <g className="eyes">
            <circle className="white" cx="17" cy="17" r="5.6" />
            <circle className="white" cx="31" cy="17" r="5.6" />
            <g className="pupils">
              <circle cx="17" cy="17" r="2.7" />
              <circle cx="31" cy="17" r="2.7" />
            </g>
          </g>
          <path className="line" d="M21 25.5q3 2.6 6 0" />
        </>
      )}
      {mood === 'happy' && (
        <>
          <path className="line" d="M12.5 18.5q4-6 8 0M27.5 18.5q4-6 8 0" />
          <path className="mouth" d="M18.5 22h11q-1 7-5.5 7t-5.5-7z" />
        </>
      )}
      {mood === 'asleep' && (
        <>
          <path className="line" d="M12.5 17q4 4 8 0M27.5 17q4 4 8 0" />
          <circle className="mouth" cx="24" cy="25" r="1.8" />
        </>
      )}
      {mood === 'saved' && (
        <>
          <path className="line" d="M13 21h7M28 21h7M21 27h6" />
          <g className="hat">
            <path d="M14 11 16-3q8-4 16 0l2 14z" />
            <rect x="7" y="9" width="34" height="5" rx="2.5" />
            <path className="band" d="M14.5 6.5h19" />
          </g>
        </>
      )}
      {label && (
        <text x="24" y="43.5" textAnchor="middle">{label}</text>
      )}
    </svg>
  )
}

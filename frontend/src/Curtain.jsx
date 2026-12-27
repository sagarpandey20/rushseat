export default function Curtain({ closed }) {
  return (
    <div className={`curtain ${closed ? 'closed' : ''}`} aria-hidden="true">
      <div className="drape left" />
      <div className="drape right" />
      <div className="valance" />
    </div>
  )
}

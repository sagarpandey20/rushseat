import { useRef } from 'react'
import { prefersLessMotion } from './effects'

// A paper ticket that tilts towards the pointer
export default function Ticket({ stub, colour = 'butter', className = '', children }) {
  const ref = useRef(null)

  function tilt(event) {
    if (event.pointerType === 'touch' || prefersLessMotion()) return
    const box = ref.current.getBoundingClientRect()
    const x = (event.clientX - box.x) / box.width - 0.5
    const y = (event.clientY - box.y) / box.height - 0.5
    ref.current.style.transform = `perspective(900px) rotateX(${-y * 7}deg) rotateY(${x * 7}deg)`
  }

  return (
    <div
      ref={ref}
      className={`ticket ${colour} ${className}`}
      onPointerMove={tilt}
      onPointerLeave={() => (ref.current.style.transform = '')}
    >
      <div className="paper">
        <div className="stub">{stub}</div>
        <div className="ticket-body">{children}</div>
      </div>
    </div>
  )
}

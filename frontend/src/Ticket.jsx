import { useRef } from 'react'
import { prefersLessMotion } from './effects'

// A paper ticket that tilts towards the pointer
export default function Ticket({ stub, colour = 'wine', className = '', children }) {
  const ref = useRef(null)

  function tilt(event) {
    if (event.pointerType === 'touch' || prefersLessMotion()) return
    const box = ref.current.getBoundingClientRect()
    const x = (event.clientX - box.x) / box.width - 0.5
    const y = (event.clientY - box.y) / box.height - 0.5
    ref.current.style.transform = `perspective(1100px) rotateX(${-y * 3}deg) rotateY(${x * 3}deg)`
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

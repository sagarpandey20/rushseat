// Animations and sounds. Nothing here affects how booking works.
import { useEffect } from 'react'

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export const prefersLessMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function animate(element, frames, options) {
  if (!element || prefersLessMotion()) return null
  return element.animate(frames, options)
}

// ---------- Seat reactions ----------

export function shake(element) {
  animate(
    element,
    [0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 380 },
  )
}

export function flop(element) {
  animate(
    element,
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.25, 0.6)', offset: 0.35 },
      { transform: 'scale(0.9, 1.15)', offset: 0.65 },
      { transform: 'scale(1)' },
    ],
    { duration: 480, easing: 'ease-out' },
  )
}

// Seats hop one after another, starting from the chosen seat
export function hopWave(room, origin, { height = 10, reach = Infinity } = {}) {
  if (!room || !origin) return
  const start = origin.getBoundingClientRect()
  const seats = [...room.querySelectorAll('.seat')].map((seat) => {
    const box = seat.getBoundingClientRect()
    return {
      seat,
      distance: Math.hypot(box.x - start.x, box.y - start.y) / start.width,
    }
  })
  for (const { seat, distance } of seats) {
    if (distance > reach) continue
    animate(
      seat.firstElementChild,
      [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(2px) scale(1.12, 0.86)', offset: 0.2 },
        { transform: `translateY(-${height}px) scale(0.94, 1.1)`, offset: 0.55 },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: 480, delay: distance * 55, easing: 'ease-in-out' },
    )
  }
}

export function confetti(element) {
  if (!element || prefersLessMotion()) return
  const box = element.getBoundingClientRect()
  const colours = ['#ffc83d', '#ff4f81', '#6fe0b8', '#cbbcff']
  for (let i = 0; i < 70; i++) {
    const piece = document.createElement('i')
    piece.className = 'confetti'
    piece.style.left = `${box.x + box.width / 2}px`
    piece.style.top = `${box.y + box.height / 3}px`
    piece.style.background = colours[i % colours.length]
    document.body.append(piece)

    const x = (Math.random() - 0.5) * 760
    const up = -140 - Math.random() * 320
    const spin = (Math.random() - 0.5) * 1400
    piece.animate(
      [
        { transform: 'translate(0, 0)' },
        {
          transform: `translate(${x * 0.7}px, ${up}px) rotate(${spin / 2}deg)`,
          easing: 'ease-in',
          offset: 0.35,
        },
        {
          transform: `translate(${x}px, 460px) rotate(${spin}deg)`,
          opacity: 0,
        },
      ],
      { duration: 1500 + Math.random() * 900, easing: 'ease-out' },
    ).onfinish = () => piece.remove()
  }
}

// ---------- Eyes that follow the pointer ----------

export function useGaze(ref) {
  useEffect(() => {
    if (prefersLessMotion()) return
    let frame = 0

    function look(event) {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const chairs = [...(ref.current?.querySelectorAll('.chair.awake') ?? [])]
        if (chairs.length > 300) return
        const boxes = chairs.map((chair) => chair.getBoundingClientRect())
        chairs.forEach((chair, i) => {
          const box = boxes[i]
          const dx = event.clientX - (box.x + box.width / 2)
          const dy = event.clientY - (box.y + box.height / 3)
          const distance = Math.hypot(dx, dy) || 1
          const pull = Math.min(1, distance / box.width) * 2.6
          chair.style.setProperty('--look-x', `${(dx / distance) * pull}px`)
          chair.style.setProperty('--look-y', `${(dy / distance) * pull}px`)
        })
      })
    }

    window.addEventListener('pointermove', look)
    return () => {
      window.removeEventListener('pointermove', look)
      cancelAnimationFrame(frame)
    }
  }, [ref])
}

// ---------- Sounds, made by the browser with no audio files ----------

// Each note is [start frequency, end frequency, start time, length]
const sounds = {
  boing: [[190, 520, 0, 0.16]],
  release: [[480, 170, 0, 0.18]],
  nope: [[170, 130, 0, 0.1], [140, 95, 0.13, 0.16]],
  tada: [
    [392, 392, 0, 0.12],
    [523, 523, 0.11, 0.12],
    [659, 659, 0.22, 0.12],
    [784, 790, 0.33, 0.4],
  ],
}

let audio
export const soundIsOn = () => localStorage.getItem('sound') === 'on'
export const setSound = (on) => localStorage.setItem('sound', on ? 'on' : 'off')

export function play(name) {
  if (!soundIsOn()) return
  audio ??= new AudioContext()
  audio.resume()
  for (const [from, to, delay, length] of sounds[name]) {
    const start = audio.currentTime + delay
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(from, start)
    tone.frequency.exponentialRampToValueAtTime(to, start + length)
    volume.gain.setValueAtTime(0.16, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + length)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + length)
  }
}

// Animations and sounds. Nothing here affects how booking works.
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
    [0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 300 },
  )
}

export function dim(element) {
  animate(element, [{ filter: 'brightness(2)' }, { filter: 'brightness(1)' }], {
    duration: 900,
  })
}

// Light spreads across the room, starting from the chosen seat
export function lightWave(room, origin, reach = Infinity) {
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
        { filter: 'brightness(1)', transform: 'translateY(0)' },
        { filter: 'brightness(1.75)', transform: 'translateY(-5px)', offset: 0.4 },
        { filter: 'brightness(1)', transform: 'translateY(0)' },
      ],
      { duration: 620, delay: distance * 60, easing: 'ease-in-out' },
    )
  }
}

// Small pieces of brass foil fall when a booking is confirmed
export function foil(element) {
  if (!element || prefersLessMotion()) return
  const box = element.getBoundingClientRect()
  const colours = ['#d9bc84', '#b9965a', '#efe0bd', '#b56a70']
  for (let i = 0; i < 44; i++) {
    const piece = document.createElement('i')
    piece.className = 'foil'
    piece.style.left = `${box.x + box.width / 2}px`
    piece.style.top = `${box.y}px`
    piece.style.background = colours[i % colours.length]
    document.body.append(piece)

    const x = (Math.random() - 0.5) * 520
    const up = -80 - Math.random() * 210
    const flips = 2 + Math.random() * 4
    piece.animate(
      [
        { transform: 'translate(0, 0)', easing: 'ease-out' },
        {
          transform: `translate(${x * 0.8}px, ${up}px) rotateX(${flips * 180}deg)`,
          easing: 'ease-in',
          offset: 0.3,
        },
        {
          transform: `translate(${x}px, 380px) rotateX(${flips * 540}deg) rotate(60deg)`,
          opacity: 0,
        },
      ],
      { duration: 2000 + Math.random() * 1200 },
    ).onfinish = () => piece.remove()
  }
}

// ---------- Sounds, made by the browser with no audio files ----------

// Each note is [start frequency, end frequency, start time, length]
const sounds = {
  hold: [[330, 330, 0, 0.18], [494, 494, 0.09, 0.3]],
  release: [[330, 330, 0, 0.16], [247, 247, 0.09, 0.28]],
  nope: [[165, 155, 0, 0.18]],
  booked: [
    [330, 330, 0, 0.5],
    [415, 415, 0.12, 0.5],
    [494, 494, 0.24, 0.6],
    [659, 659, 0.36, 0.9],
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
    tone.type = 'sine'
    tone.frequency.setValueAtTime(from, start)
    tone.frequency.exponentialRampToValueAtTime(to, start + length)
    volume.gain.setValueAtTime(0.11, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + length)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + length)
  }
}

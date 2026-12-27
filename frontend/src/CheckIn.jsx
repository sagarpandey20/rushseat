import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { play } from './effects'

// Shows the camera and calls onCode with the first QR code it sees
function Scanner({ onCode, onError }) {
  const videoRef = useRef(null)

  useEffect(() => {
    let stream
    let timer
    let isStopped = false
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })

    function readFrame() {
      const video = videoRef.current
      if (isStopped || !video?.videoWidth) return
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0)
      const image = context.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(image.data, image.width, image.height)
      if (code?.data) {
        isStopped = true
        onCode(code.data)
      }
    }

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (isStopped) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        timer = setInterval(readFrame, 200)
      } catch {
        if (!isStopped) {
          onError("Can't use the camera. Allow access, or type the code instead.")
        }
      }
    }

    start()
    return () => {
      isStopped = true
      clearInterval(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [onCode, onError])

  return <video ref={videoRef} className="scanner" muted playsInline />
}

export default function CheckIn({ event, onBack }) {
  const [isScanning, setIsScanning] = useState(false)
  const [result, setResult] = useState(null)

  async function check(code) {
    setIsScanning(false)
    try {
      const guest = await api(`/organiser/events/${event.id}/check-in`, {
        method: 'POST',
        json: { ticket_code: code.trim() },
      })
      setResult({ ok: true, title: `Welcome, ${guest.name}`, text: `Seat ${guest.seat}` })
      play('booked')
    } catch (err) {
      const text = err.status === 422 ? "That isn't a RushSeat ticket code" : err.message
      const isBadTicket = [404, 409, 422].includes(err.status)
      const title = isBadTicket ? 'Do not admit' : "Couldn't check this ticket"
      setResult({ ok: false, title, text })
      play('nope')
    }
  }

  // Scanner's effect restarts if these change, so they must stay the same
  const checkRef = useRef(check)
  useEffect(() => {
    checkRef.current = check
  })
  const [handleCode] = useState(() => (code) => checkRef.current(code))
  const [handleError] = useState(() => (text) => {
    setIsScanning(false)
    setResult({ ok: false, title: 'Camera unavailable', text })
  })

  function submitCode(submitEvent) {
    submitEvent.preventDefault()
    const form = submitEvent.target
    check(new FormData(form).get('code'))
    form.reset()
  }

  return (
    <main className="page check-in">
      <button className="link" onClick={onBack}>Back to your events</button>
      <h1>Check in guests</h1>
      <p>{event.title}</p>

      <div className="door" aria-live="assertive">
        {isScanning && <Scanner onCode={handleCode} onError={handleError} />}
        {!isScanning && result && (
          <div className={`result ${result.ok ? 'ok' : 'stop'}`}>
            <h2>{result.title}</h2>
            <p>{result.text}</p>
          </div>
        )}
        {!isScanning && !result && <p>Scan a guest's QR code to check them in.</p>}
      </div>

      <button
        className="button primary"
        onClick={() => {
          setResult(null)
          setIsScanning(!isScanning)
        }}
      >
        {isScanning ? 'Stop camera' : result ? 'Scan next ticket' : 'Start camera'}
      </button>

      <form className="code-form" onSubmit={submitCode}>
        <label>
          Or type the ticket code
          <input name="code" required autoComplete="off" />
        </label>
        <button className="button">Check in</button>
      </form>
    </main>
  )
}

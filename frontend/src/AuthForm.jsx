import { useRef, useState } from 'react'
import { api } from './api'
import Chair from './Chair'
import { play, shake, useGaze } from './effects'

export default function AuthForm({ onLogin, notice }) {
  const [isSignup, setIsSignup] = useState(false)
  const [isTypingPassword, setIsTypingPassword] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')
  const boothRef = useRef(null)
  useGaze(boothRef)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsBusy(true)
    const { name, email, password } = Object.fromEntries(
      new FormData(event.target),
    )
    try {
      if (isSignup) {
        await api('/auth/signup', {
          method: 'POST',
          json: { name, email, password },
        })
      }
      const { access_token } = await api('/auth/login', {
        method: 'POST',
        form: { username: email, password },
      })
      localStorage.setItem('token', access_token)
      play('tada')
      await onLogin()
    } catch (err) {
      setError(err.message)
      setIsBusy(false)
      play('nope')
      shake(boothRef.current)
    }
  }

  return (
    <main className="booth-page">
      <div className="booth" ref={boothRef}>
        <div className="booth-chair">
          <Chair mood={isTypingPassword ? 'asleep' : 'awake'} />
        </div>
        <form onSubmit={handleSubmit}>
          <h1>{isSignup ? 'Grab a spot' : 'Your seat is waiting'}</h1>
          {notice && !error && <p className="notice">{notice}</p>}
          {isSignup && (
            <label>
              Name
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              minLength={8}
              onFocus={() => setIsTypingPassword(true)}
              onBlur={() => setIsTypingPassword(false)}
            />
          </label>
          {isTypingPassword && <p className="hint">Not looking, promise.</p>}
          {error && <p role="alert" className="error">{error}</p>}
          <button className="button primary wide" disabled={isBusy}>
            {isSignup ? 'Create account' : 'Log in'}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              setIsSignup(!isSignup)
              setError('')
            }}
          >
            {isSignup ? 'I already have an account' : 'Create an account'}
          </button>
        </form>
      </div>
    </main>
  )
}

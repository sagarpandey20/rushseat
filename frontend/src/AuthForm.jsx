import { useState } from 'react'
import { api } from './api'
import { play } from './effects'

export default function AuthForm({ onLogin, notice }) {
  const [isSignup, setIsSignup] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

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
      await onLogin()
    } catch (err) {
      setError(err.message)
      setIsBusy(false)
      play('nope')
    }
  }

  // The light on the curtain follows the pointer
  function moveLight(event) {
    event.currentTarget.style.setProperty('--light-x', `${event.clientX}px`)
    event.currentTarget.style.setProperty('--light-y', `${event.clientY}px`)
  }

  return (
    <main className="foyer" onPointerMove={moveLight}>
      <div className="foyer-title">
        <h1>RushSeat</h1>
        <p>See the room, pick your seat, and it's held while you decide.</p>
      </div>
      <form onSubmit={handleSubmit}>
        <h2>{isSignup ? 'Create your account' : 'Log in'}</h2>
        {notice && !error && <p>{notice}</p>}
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
          />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="button primary" disabled={isBusy}>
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
    </main>
  )
}

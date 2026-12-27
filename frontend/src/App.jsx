import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import AuthForm from './AuthForm'
import Curtain from './Curtain'
import EventList from './EventList'
import EventPage from './EventPage'
import MyTickets from './MyTickets'
import OrganiserPage from './OrganiserPage'
import SlowNotice from './SlowNotice'
import { play, prefersLessMotion, setSound, soundIsOn, wait } from './effects'

export default function App() {
  const [user, setUser] = useState(null)
  const [isChecking, setIsChecking] = useState(true)
  const [scene, setScene] = useState({ name: 'events' })
  const [isChanging, setIsChanging] = useState(false)
  const [hasSound, setHasSound] = useState(soundIsOn)
  const [notice, setNotice] = useState('')

  const loadUser = useCallback(async () => {
    if (localStorage.getItem('token')) {
      try {
        setUser(await api('/auth/me'))
        setNotice('')
      } catch (err) {
        if (err.status !== 401) setNotice(err.message)
      }
    }
    setIsChecking(false)
  }, [])

  const logOut = useCallback((reason = '') => {
    localStorage.removeItem('token')
    setUser(null)
    setScene({ name: 'events' })
    setNotice(reason)
  }, [])

  useEffect(() => {
    const start = setTimeout(loadUser, 0)
    const expire = () => logOut('Your session ended. Log in to carry on.')
    // Another tab logged in or out, so reload as the current user
    const syncTabs = (event) => {
      if (event.key === 'token') window.location.reload()
    }
    window.addEventListener('storage', syncTabs)
    window.addEventListener('session-expired', expire)
    return () => {
      clearTimeout(start)
      window.removeEventListener('storage', syncTabs)
      window.removeEventListener('session-expired', expire)
    }
  }, [loadUser, logOut])

  // Close the curtain, change the scenery, open it again
  async function goTo(newScene) {
    if (isChanging) return
    if (!prefersLessMotion()) {
      setIsChanging(true)
      await wait(900)
    }
    setScene(newScene)
    window.scrollTo(0, 0)
    await wait(120)
    setIsChanging(false)
  }

  function toggleSound() {
    setSound(!hasSound)
    setHasSound(!hasSound)
    play('hold')
  }

  const showEvents = () => goTo({ name: 'events' })
  const showTickets = () => goTo({ name: 'tickets' })
  const showOrganiser = () => goTo({ name: 'organiser' })
  const isInHall = user && scene.name === 'hall'

  return (
    <div className={`theatre ${isInHall ? 'lights-down' : ''}`}>
      <Curtain closed={!user || isChanging} />
      <SlowNotice />

      {!user && !isChecking && <AuthForm onLogin={loadUser} notice={notice} />}

      {user && (
        <>
          <nav>
            <span className="logo">RushSeat</span>
            <button
              aria-current={scene.name === 'events' ? 'page' : undefined}
              onClick={showEvents}
            >
              Shows
            </button>
            <button
              aria-current={scene.name === 'tickets' ? 'page' : undefined}
              onClick={showTickets}
            >
              My tickets
            </button>
            {user.role === 'organiser' && (
              <button
                aria-current={scene.name === 'organiser' ? 'page' : undefined}
                onClick={showOrganiser}
              >
                Organise
              </button>
            )}
            <button onClick={toggleSound}>
              {hasSound ? 'Sound on' : 'Sound off'}
            </button>
            <button onClick={() => logOut()}>Log out</button>
          </nav>

          {scene.name === 'events' && (
            <EventList onChoose={(event) => goTo({ name: 'hall', event })} />
          )}
          {scene.name === 'tickets' && <MyTickets onBrowse={showEvents} />}
          {scene.name === 'organiser' && <OrganiserPage />}
          {scene.name === 'hall' && (
            <EventPage
              key={scene.event.id}
              event={scene.event}
              onBack={showEvents}
              onSeeTickets={showTickets}
            />
          )}
        </>
      )}
    </div>
  )
}

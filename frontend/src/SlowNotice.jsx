import { useEffect, useState } from 'react'

export default function SlowNotice() {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    const update = (event) => setIsSlow(event.detail)
    window.addEventListener('server-slow', update)
    return () => window.removeEventListener('server-slow', update)
  }, [])

  if (!isSlow) return null
  return (
    <p className="slow-notice" role="status">
      The server is waking up. This can take about a minute.
    </p>
  )
}

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const showSlow = (isSlow) =>
  window.dispatchEvent(new CustomEvent('server-slow', { detail: isSlow }))

// Every request to the backend goes through this function
export async function api(path, { method = 'GET', json, form } = {}) {
  const headers = {}
  const token = localStorage.getItem('token')
  if (token) headers.Authorization = `Bearer ${token}`
  if (json) headers['Content-Type'] = 'application/json'

  // Free hosting sleeps when idle, so say so if a reply takes too long
  const slowTimer = setTimeout(() => showSlow(true), 4000)
  let response
  try {
    response = await fetch(API + path, {
      method,
      headers,
      body: json ? JSON.stringify(json) : form && new URLSearchParams(form),
    })
  } catch {
    throw new Error("Can't reach the server. Try again in a minute.")
  } finally {
    clearTimeout(slowTimer)
    showSlow(false)
  }

  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    // The login token has expired, so tell App to show the login screen
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event('session-expired'))
    }
    const detail = data.detail
    const error = new Error(
      Array.isArray(detail) ? detail[0].msg : (detail ?? 'Something went wrong'),
    )
    error.status = response.status
    throw error
  }
  return data
}

export function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

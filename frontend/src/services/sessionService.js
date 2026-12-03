// Client-side session utilities.
// The backend remains responsible for JWT verification.

export function isTokenExpired(token) {
  if (!token) return true

  try {
    const parts = token.split('.')

    if (parts.length !== 3) return true

    const encoded = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')

    const payload = JSON.parse(atob(encoded))

    return (
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      payload.exp * 1000 <= Date.now()
    )
  } catch {
    return true
  }
}

export function clearSession(expectedToken) {
  const currentToken = localStorage.getItem('access_token')

  // Never remove a newer session because an older
  // request failed.
  if (
    expectedToken !== undefined &&
    currentToken !== expectedToken
  ) {
    return false
  }

  localStorage.removeItem('access_token')
  localStorage.removeItem('user')

  return true
}

export function expireSession(expectedToken) {
  if (!expectedToken) return

  let user = null

  try {
    user = JSON.parse(localStorage.getItem('user'))
  } catch {
    // Invalid cached user data.
  }

  if (!clearSession(expectedToken)) return

  const pathname = window.location.pathname

  const protectedWorkspace =
    /^\/(provider|customer)\//.test(pathname) &&
    !/\/(login|register)\/?$/.test(pathname)

  if (protectedWorkspace) {
    const role =
      user?.role === 'provider'
        ? 'provider'
        : 'customer'

    window.location.replace(
      `/${role}/login?reason=session_expired`
    )
  } else {
    window.location.reload()
  }
}

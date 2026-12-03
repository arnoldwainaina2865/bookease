
import api from './api'

import {
  clearSession,
  isTokenExpired,
} from './sessionService'

export const loginUser = async (email, password) => {
  const response = await api.post('/auth/login', {
    email,
    password,
  })

  const { access_token, user } = response.data

  if (!access_token || !user) {
    throw new Error('Invalid login response from server.')
  }

  // Store authentication details.
  localStorage.setItem('access_token', access_token)
  localStorage.setItem('user', JSON.stringify(user))

  return response.data
}

export const logoutUser = () => {
  clearSession()
}
const logoutRequests = new Map()

export const secureLogoutUser = async () => {
  const token = localStorage.getItem('access_token')

  if (!token) {
    logoutUser()

    return {
      success: true,
      status: 'no_session',
      warning: null,
    }
  }

  // Reuse pending logout requests for the same JWT only.
  if (logoutRequests.has(token)) {
    return logoutRequests.get(token)
  }

  const logoutRequest = (async () => {
    try {
      const response = await api.post(
        '/auth/logout',
        null,
        {
          timeout: 10000,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (response.data?.success !== true) {
        throw new Error('Unexpected logout response.')
      }

      return {
        success: true,
        status: 'revoked',
        warning: null,
      }
    } catch (error) {
      const status = error.response?.status
      const message = error.response?.data?.msg

      // An expired JWT can no longer authenticate requests.
      if (status === 401 && message === 'Token has expired') {
        return {
          success: true,
          status: 'expired',
          warning: null,
        }
      }

      // Do not assume other authentication failures
      // prove permanent server-side revocation.
      return {
        success: false,
        status: 'local_only',
        warning:
          'You have been signed out on this device, but we could not confirm server-side session revocation.',
      }
    } finally {
      // Do not clear a different authenticated session.
      if (localStorage.getItem('access_token') === token) {
        logoutUser()
      }
    }
  })()

  logoutRequests.set(token, logoutRequest)

  try {
    return await logoutRequest
  } finally {
    logoutRequests.delete(token)
  }
}

export const getCurrentUser = () => {
  try {
    const user = localStorage.getItem('user')

    return user ? JSON.parse(user) : null
  } catch {
    return null
  }
}

export const isAuthenticated = () => {
  const token = localStorage.getItem('access_token')

  return Boolean(token && !isTokenExpired(token))
}

// Register either a customer or a service provider.
export const registerUser = async (userData) => {
  const response = await api.post('/auth/register', userData)

  return response.data
}

// Keep this alias so the existing registration page still works.
export const registerCustomer = registerUser

// Request a password recovery email.
export const requestPasswordReset = async (email) => {
  const response = await api.post('/auth/forgot-password', {
    email,
  })

  return response.data
}

// Reset a password using a single-use recovery token.
export const resetUserPassword = async (token, newPassword) => {
  const response = await api.post('/auth/reset-password', {
    token,
    new_password: newPassword,
  })

  return response.data
}


// Request a single-use Google authentication challenge.
export const requestGoogleChallenge = async (role) => {
  const response = await api.post('/auth/google/challenge', {
    role,
  })

  return response.data
}


// Exchange a verified Google credential for a BookEase session.
export const loginWithGoogle = async (credential, role, business) => {
  const response = await api.post('/auth/google', {
    credential,
    role,
    ...(business ? { business } : {}),
  })

  const { access_token, user } = response.data

  if (!access_token || !user || user.role !== role) {
    throw new Error('Invalid Google authentication response.')
  }

  localStorage.setItem('access_token', access_token)
  localStorage.setItem('user', JSON.stringify(user))

  return response.data
}


// Request a challenge for an existing authenticated account.
export const requestGoogleLinkChallenge = async () => {
  const response = await api.post('/auth/google/link/challenge')

  return response.data
}


// Connect Google to an existing BookEase account.
export const linkGoogleAccount = async (
  credential,
  currentPassword
) => {
  const response = await api.post('/auth/google/link', {
    credential,
    current_password: currentPassword,
  })

  return response.data
}

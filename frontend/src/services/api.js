import axios from 'axios'

import {
  expireSession,
  isTokenExpired,
} from './sessionService'

const configuredBaseURL =
  import.meta.env.VITE_API_BASE_URL?.trim()

const baseURL = (
  configuredBaseURL ||
  (import.meta.env.DEV
    ? 'http://127.0.0.1:5000/api'
    : '/api')
).replace(/\/+$/, '')

const api = axios.create({
  baseURL,
  timeout: 30000,
})

const publicAuthEndpoints = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/google',
  '/auth/google/challenge',
])

api.interceptors.request.use((config) => {
  const endpoint = config.url?.split('?')[0]

  if (publicAuthEndpoints.has(endpoint)) {
    return config
  }

  const token = localStorage.getItem('access_token')

  if (token && !config.headers.Authorization) {
    if (isTokenExpired(token)) {
      expireSession(token)

      return Promise.reject(
        new axios.CanceledError('Session expired.')
      )
    }

    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,

  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.msg

    const invalidSessionMessages = new Set([
      'Token has expired',
      'Token has been revoked',
    ])

    const authorization =
      error.config?.headers?.Authorization

    if (
      status === 401 &&
      invalidSessionMessages.has(message) &&
      typeof authorization === 'string' &&
      authorization.startsWith('Bearer ')
    ) {
      const token = authorization.slice(7)

      expireSession(token)
    }

    return Promise.reject(error)
  }
)

export default api

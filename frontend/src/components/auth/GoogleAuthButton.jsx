import { useRef, useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { LoaderCircle } from 'lucide-react'

import {
  requestGoogleChallenge,
  requestGoogleLinkChallenge,
} from '../../services/authService'

function GoogleAuthButton({
  role,
  purpose = 'authenticate',
  onCredential,
  disabled = false,
  validate,
  text = 'continue_with',
}) {
  const [nonce, setNonce] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const expiresAt = useRef(0)
  const busy = useRef(false)

  const prepareGoogle = async () => {
    if (busy.current || disabled) return

    if (validate && !validate()) return

    busy.current = true
    setLoading(true)
    setError('')

    try {
      const response =
        purpose === 'link'
          ? await requestGoogleLinkChallenge()
          : await requestGoogleChallenge(role)

      if (!response.nonce) {
        throw new Error('Unable to prepare Google sign-in.')
      }

      expiresAt.current =
        Date.now() + response.expires_in * 1000

      setNonce(response.nonce)
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to connect to Google.'
      )
    } finally {
      busy.current = false
      setLoading(false)
    }
  }

  const handleSuccess = async (response) => {
    if (busy.current || disabled) return

    setError('')

    if (Date.now() >= expiresAt.current) {
      setNonce('')
      setError('Google sign-in expired. Please try again.')
      return
    }

    if (!response.credential) {
      setNonce('')
      setError('Google did not return a valid credential.')
      return
    }

    busy.current = true
    setLoading(true)

    try {
      await onCredential(response.credential)
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Google authentication failed.'
      )
    } finally {
      busy.current = false
      setLoading(false)
      setNonce('')
    }
  }

  if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
    return null
  }

  return (
    <div className="space-y-3">
      {error && (
        <p
          role="alert"
          className="rounded-button bg-danger-soft px-4 py-3 text-sm text-danger-text"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div
          role="status"
          className="flex min-h-11 items-center justify-center gap-2 text-sm text-muted"
        >
          <LoaderCircle size={18} className="animate-spin" />
          Connecting securely...
        </div>
      ) : nonce && !disabled ? (
        <div className="space-y-2">
          <div className="flex justify-center overflow-hidden">
            <GoogleLogin
              key={nonce}
              nonce={nonce}
              onSuccess={handleSuccess}
              onError={() => {
                setNonce('')
                setError('Google sign-in was unsuccessful. Please try again.')
              }}
              theme="outline"
              size="large"
              shape="rectangular"
              text={text}
              logo_alignment="left"
              useOneTap={false}
            />
          </div>

          <button
            type="button"
            onClick={() => setNonce('')}
            className="block w-full text-center text-xs text-muted hover:underline"
          >
            Cancel or restart Google sign-in
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={prepareGoogle}
          disabled={disabled}
          className="flex min-h-12 w-full items-center justify-center gap-3 rounded-button border border-border bg-surface px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-surface-muted disabled:opacity-50"
        >
          <svg
            viewBox="0 0 48 48"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.9z" />
            <path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.5-4.9l-6.6-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44z" />
            <path fill="#FBBC05" d="M12.6 27.7a12.6 12.6 0 0 1 0-7.4v-5.2H5.8a20 20 0 0 0 0 17.8z" />
            <path fill="#EA4335" d="M24 11.9c3 0 5.6 1 7.7 3l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.2C14.2 15.5 18.7 11.9 24 11.9z" />
          </svg>

          {purpose === 'link'
            ? 'Connect Google account'
            : 'Continue with Google'}
        </button>
      )}
    </div>
  )
}

export default GoogleAuthButton

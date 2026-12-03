import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, X, LoaderCircle } from 'lucide-react'
import { GoogleLogin } from '@react-oauth/google'
import { toast } from 'react-toastify'

import {
  requestAccountClosureChallenge,
  closeProviderAccount,
} from '../../services/accountManagementService'

import { logoutUser } from '../../services/authService'

export default function AccountClosureDialog({
  account,
  onClose,
}) {
  const navigate = useNavigate()
  const dialogRef = useRef(null)
  const busyRef = useRef(false)
  const mountedRef = useRef(false)
  const googleAttemptRef = useRef(null)

  const [method, setMethod] = useState(
    account.has_password ? 'password' : 'google'
  )

  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [nonce, setNonce] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const googleAvailable = Boolean(
    account.google_connected &&
    import.meta.env.VITE_GOOGLE_CLIENT_ID
  )

  useEffect(() => {
    const dialog = dialogRef.current

    mountedRef.current = true
    dialog.showModal()

    return () => {
      mountedRef.current = false
      googleAttemptRef.current = null
      dialog.close()
    }
  }, [])

  const cancelClosure = () => {
    if (busyRef.current) return

    googleAttemptRef.current = null
    mountedRef.current = false
    onClose()
  }

  const changeMethod = (value) => {
    if (busyRef.current) return

    googleAttemptRef.current = null
    setMethod(value)
    setPassword('')
    setNonce('')
    setError('')
  }

  const submitClosure = async (verification) => {
    if (
      !mountedRef.current ||
      busyRef.current ||
      confirmation !== 'DELETE' ||
      !account.can_close_account
    ) return

    busyRef.current = true
    setBusy(true)
    setError('')

    const submittedToken =
      localStorage.getItem('access_token')

    try {
      const response = await closeProviderAccount({
        confirmation,
        ...verification,
      })

      if (!response.success) {
        throw new Error('Account closure was not confirmed.')
      }

      if (
        localStorage.getItem('access_token') !== submittedToken
      ) return

      logoutUser()

      toast.success(
        'Your provider account has been permanently closed.'
      )

      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to confirm account closure. Please try again.'
      )

      setNonce('')
      setPassword('')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const prepareGoogleVerification = async () => {
    if (
      !mountedRef.current ||
      busyRef.current ||
      confirmation !== 'DELETE' ||
      !account.can_close_account
    ) return

    busyRef.current = true
    setBusy(true)
    setError('')

    googleAttemptRef.current = null

    const requestedToken =
      localStorage.getItem('access_token')

    try {
      const response =
        await requestAccountClosureChallenge()

      if (
        !mountedRef.current ||
        !requestedToken ||
        requestedToken !== localStorage.getItem('access_token')
      ) return

      googleAttemptRef.current = {
        nonce: response.nonce,
        token: requestedToken,
      }

      setNonce(response.nonce)
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to prepare Google verification.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (method === 'password' && password) {
      submitClosure({
        method: 'password',
        password,
      })
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="closure-title"
      onCancel={(event) => {
        event.preventDefault()

        cancelClosure()
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-card border border-border bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/50"
    >
      <div className="flex items-start gap-3 border-b border-border p-6">
        <AlertTriangle
          size={26}
          className="shrink-0 text-danger-text"
        />

        <div className="flex-1">
          <h2
            id="closure-title"
            className="font-heading text-lg font-bold"
          >
            Delete provider account?
          </h2>

          <p className="mt-1 text-sm text-muted">
            This action cannot be undone.
          </p>
        </div>

        <button
          type="button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={cancelClosure}
          className="rounded-button p-1 text-muted"
        >
          <X size={20} />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 p-6"
      >
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p>
            Your business will be removed from BookEase,
            your account access permanently disabled,
            and your existing sessions revoked.
          </p>

          <p>
            Necessary historical bookings, service records
            and customer reviews will be retained.
          </p>
        </div>

        <fieldset disabled={busy} className="space-y-3">
          <legend className="mb-3 text-sm font-semibold">
            Verify your identity
          </legend>

          {account.has_password && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="verification"
                checked={method === 'password'}
                onChange={() => changeMethod('password')}
                className="accent-primary"
              />
              Current password
            </label>
          )}

          {googleAvailable && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="verification"
                checked={method === 'google'}
                onChange={() => changeMethod('google')}
                className="accent-primary"
              />
              Connected Google account
            </label>
          )}
        </fieldset>

        {method === 'password' && (
          <label className="block space-y-2">
            <span className="text-sm font-medium">
              Current password
            </span>

            <input
              type="password"
              autoComplete="current-password"
              value={password}
              disabled={busy}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              required
              className="w-full rounded-input border border-border bg-surface px-3 py-2.5 text-sm"
            />
          </label>
        )}

        <label className="block space-y-2">
          <span className="text-sm font-medium">
            Type DELETE to confirm
          </span>

          <input
            type="text"
            value={confirmation}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            placeholder="DELETE"
            onChange={(event) => {
              if (busyRef.current) return

              googleAttemptRef.current = null
              setConfirmation(event.target.value)
              setNonce('')
            }}
            className="w-full rounded-input border border-border bg-surface px-3 py-2.5 text-sm"
          />
        </label>

        {method === 'google' && googleAvailable && (
          <div className="space-y-3">
            {!nonce ? (
              <button
                type="button"
                disabled={busy || confirmation !== 'DELETE'}
                onClick={prepareGoogleVerification}
                className="w-full rounded-button border border-border px-4 py-2.5 text-sm font-medium disabled:opacity-50"
              >
                Prepare Google verification
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-danger-text">
                  Completing Google verification will
                  permanently close your account.
                </p>

                <GoogleLogin
                  key={nonce}
                  nonce={nonce}
                  onSuccess={(response) => {
                    const attempt = googleAttemptRef.current

                    if (
                      !mountedRef.current ||
                      busyRef.current ||
                      !attempt ||
                      attempt.nonce !== nonce ||
                      attempt.token !== localStorage.getItem('access_token')
                    ) return

                    googleAttemptRef.current = null

                    if (!response.credential) {
                      setError('Google credential unavailable.')
                      setNonce('')
                      return
                    }

                    submitClosure({
                      method: 'google',
                      credential: response.credential,
                    })
                  }}
                  onError={() => {
                    if (
                      !mountedRef.current ||
                      googleAttemptRef.current?.nonce !== nonce
                    ) return

                    googleAttemptRef.current = null

                    setError('Google verification failed.')
                    setNonce('')
                  }}
                />
              </div>
            )}
          </div>
        )}

        {method === 'google' && !googleAvailable && (
          <p role="alert" className="text-sm text-danger-text">
            Google verification is currently unavailable.
            Account closure cannot proceed.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger-text">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={cancelClosure}
            className="rounded-button border border-border px-4 py-2.5 text-sm font-medium"
          >
            Cancel
          </button>

          {method === 'password' && (
            <button
              type="submit"
              disabled={
                busy ||
                !password ||
                confirmation !== 'DELETE'
              }
              className="inline-flex items-center gap-2 rounded-button bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {busy && (
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
              )}

              {busy ? 'Closing account...' : 'Delete account'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  )
}

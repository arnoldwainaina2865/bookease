import { useState } from 'react'
import { ShieldCheck, CheckCircle2 } from 'lucide-react'

import GoogleAuthButton from './GoogleAuthButton'
import { linkGoogleAccount } from '../../services/authService'

function GoogleAccountConnection({ profile, onConnected }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const validate = () => {
    setError('')

    if (!password) {
      setError('Enter your current password to continue.')
      return false
    }

    return true
  }

  const handleCredential = async (credential) => {
    if (!validate()) return

    setLoading(true)
    setError('')

    try {
      const response = await linkGoogleAccount(
        credential,
        password
      )

      setPassword('')
      onConnected(response.user)
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to connect your Google account.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-card border border-border bg-surface p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-button bg-primary-soft text-primary">
          <ShieldCheck size={21} />
        </div>

        <div>
          <h2 className="font-heading text-lg font-semibold text-foreground">
            Connected accounts
          </h2>

          <p className="text-sm text-muted">
            Manage alternative ways to sign in.
          </p>
        </div>
      </div>

      <div className="rounded-card border border-border p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-foreground">
              Google
            </h3>

            <p className="mt-1 text-sm text-muted">
              {profile.google_connected
                ? 'Your Google account is connected.'
                : 'Sign in securely using your Google account.'}
            </p>
          </div>

          {profile.google_connected ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary">
              <CheckCircle2 size={15} />
              Connected
            </span>
          ) : (
            <span className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-muted">
              Not connected
            </span>
          )}
        </div>

        {profile.google_connected ? (
          <p className="mt-4 text-sm text-muted">
            You can use Google to access your existing BookEase account.
          </p>
        ) : import.meta.env.VITE_GOOGLE_CLIENT_ID ? (
          <div className="mt-5 max-w-md space-y-4 border-t border-border pt-5">
            <p className="text-sm leading-relaxed text-muted">
              Confirm your current password and select a Google account
              with the same email address as your BookEase account.
            </p>

            {error && (
              <p
                role="alert"
                className="rounded-button bg-danger-soft px-4 py-3 text-sm text-danger-text"
              >
                {error}
              </p>
            )}

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-foreground">
                Current password
              </span>

              <input
                type="password"
                autoComplete="current-password"
                value={password}
                disabled={loading}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Confirm your password"
                className="min-h-11 w-full rounded-button border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>

            <GoogleAuthButton
              role={profile.role}
              purpose="link"
              disabled={loading}
              validate={validate}
              onCredential={handleCredential}
            />
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Google authentication is currently unavailable.
          </p>
        )}
      </div>
    </section>
  )
}

export default GoogleAccountConnection

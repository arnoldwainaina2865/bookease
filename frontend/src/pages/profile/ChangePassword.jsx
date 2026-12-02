
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  AlertCircle,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react'

import { changeMyPassword } from '../../services/profileService'
import { logoutUser, getCurrentUser } from '../../services/authService'

const initialForm = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

function ChangePassword() {
  const navigate = useNavigate()

  const user = getCurrentUser()
  const role = user?.role === 'provider'
    ? 'provider'
    : 'customer'

  const [form, setForm] = useState(initialForm)
  const [visible, setVisible] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fields = [
    {
      name: 'currentPassword',
      label: 'Current password',
      autoComplete: 'current-password',
    },
    {
      name: 'newPassword',
      label: 'New password',
      autoComplete: 'new-password',
    },
    {
      name: 'confirmPassword',
      label: 'Confirm new password',
      autoComplete: 'new-password',
    },
  ]

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))

    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (loading || user?.has_password === false) return

    setError('')

    if (Object.values(form).some((value) => !value)) {
      setError('Please complete all password fields.')
      return
    }

    if (
      Array.from(form.newPassword).length < 8 ||
      new TextEncoder().encode(form.newPassword).length > 72
    ) {
      setError('Your password must contain at least 8 characters and must not exceed 72 bytes.')
      return
    }

    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    if (form.currentPassword === form.newPassword) {
      setError('Your new password must be different from your current password.')
      return
    }

    setLoading(true)


    try {
      await changeMyPassword(
        form.currentPassword,
        form.newPassword
      )

      // Clear sensitive form data.
      setForm(initialForm)
      setVisible({})

      // Remove the revoked JWT and stored user information.
      logoutUser()

      // Redirect to the appropriate authentication page.
      navigate(`/${role}/login`, {
        replace: true,
        state: {
          successMessage:
            'Password changed successfully. Please sign in with your new password.',
        },
      })
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to update your password. Please try again.'
      )
    } finally {
      setLoading(false)

    }

  }


  if (user?.has_password === false) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
            <ShieldCheck size={17} />
            Account security
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Account authentication
          </h1>

          <p className="mt-2 text-sm text-muted">
            Manage how you securely access BookEase.
          </p>
        </div>

        <section className="rounded-card border border-border bg-surface p-6 sm:p-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-button bg-primary-soft text-primary">
            <ShieldCheck size={25} />
          </div>

          <h2 className="text-lg font-semibold text-foreground">
            Your account is secured by Google
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            You created your BookEase account using Google.
            You do not have a separate BookEase password.
            Continue using Google whenever you sign in.
          </p>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            To change your Google password or manage
            two-step verification, visit your Google
            Account security settings.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="https://myaccount.google.com/security"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-button bg-primary px-5 py-3 text-sm font-semibold text-white"
            >
              Manage Google security
            </a>

            <Link
              to={`/${role}/profile`}
              className="inline-flex min-h-11 items-center justify-center rounded-button border border-border px-5 py-3 text-sm font-semibold text-foreground"
            >
              Back to my profile
            </Link>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
          <KeyRound size={17} />
          Account security
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Change password
        </h1>

        <p className="mt-2 text-sm text-muted">
          Update your password to keep your BookEase account secure.
        </p>
      </div>

      <div className="rounded-card border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-button bg-primary-soft text-primary">
            <LockKeyhole size={21} />
          </div>

          <div>
            <h2 className="font-semibold text-foreground">
              Password settings
            </h2>

            <p className="text-sm text-muted">
              Enter your current password to make changes.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-button border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
          >
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}



        <form onSubmit={handleSubmit} className="space-y-5">
          {fields.map((field) => (
            <div key={field.name}>
              <label
                htmlFor={field.name}
                className="mb-2 block text-sm font-medium text-foreground"
              >
                {field.label}
              </label>

              <div className="relative">
                <input
                  id={field.name}
                  name={field.name}
                  type={visible[field.name] ? 'text' : 'password'}
                  value={form[field.name]}
                  onChange={handleChange}
                  autoComplete={field.autoComplete}
                  disabled={loading}
                  required
                  className="w-full rounded-button border border-border bg-background px-4 py-3 pr-12 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                />

                <button
                  type="button"
                  onClick={() =>
                    setVisible((previous) => ({
                      ...previous,
                      [field.name]: !previous[field.name],
                    }))
                  }
                  disabled={loading}
                  aria-label={
                    visible[field.name]
                      ? `Hide ${field.label.toLowerCase()}`
                      : `Show ${field.label.toLowerCase()}`
                  }
                  className="absolute inset-y-0 right-3 flex items-center text-muted hover:text-foreground"
                >
                  {visible[field.name] ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>
          ))}

            <p className="text-xs text-muted">
                Your new password must contain at least 8 characters, must not exceed 72 bytes,
                and must be different from your current password.
                Changing your password will sign you out of all
                active sessions.
            </p>

          <div className="flex justify-end border-t border-border pt-5">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-button bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <KeyRound size={17} />
              )}

              {loading ? 'Updating password...' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ChangePassword

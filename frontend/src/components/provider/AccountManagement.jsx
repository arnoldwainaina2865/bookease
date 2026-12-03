import AccountClosureDialog from './AccountClosureDialog'
import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  Settings2,
  Globe,
  EyeOff,
  RefreshCw,
  Info,
} from 'lucide-react'
import { toast } from 'react-toastify'

import {
  getBusinessVisibility,
  updateBusinessVisibility,
} from '../../services/accountManagementService'

export default function AccountManagement() {
  const [account, setAccount] = useState(null)
  const [closureOpen, setClosureOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getBusinessVisibility(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return

        setAccount(response.account)
        setError('')
      })
      .catch((err) => {
        if (controller.signal.aborted) return

        setError(
          err.response?.data?.message ||
          'Unable to retrieve account settings.'
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshKey])

  const toggleVisibility = async () => {
    if (!account || saving) return

    setSaving(true)
    setError('')

    try {
      const response = await updateBusinessVisibility(
        !account.is_available
      )

      setAccount(response.account)

      toast.success(response.message)

      window.dispatchEvent(
        new Event('bookease:location-updated')
      )
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to update business visibility.'

      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const refresh = () => {
    setLoading(true)
    setError('')
    setRefreshKey((value) => value + 1)
  }

  return (
    <section
      id="account-management"
      className="scroll-mt-24 overflow-hidden rounded-card border border-border bg-surface shadow-sm"
    >
      <div className="flex items-start gap-4 border-b border-border p-5 sm:p-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Settings2 size={24} />
        </div>

        <div>
          <h2 className="font-heading text-lg font-bold">
            Business &amp; Account Management
          </h2>

          <p className="mt-1 text-sm text-muted">
            Manage your business visibility and account access.
          </p>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {loading ? (
          <p role="status" className="text-sm text-muted">
            Loading account settings...
          </p>
        ) : !account ? (
          <div role="alert" className="space-y-3">
            <p className="text-sm text-danger-text">
              {error || 'Account settings unavailable.'}
            </p>

            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-2 rounded-button border border-border px-4 py-2 text-sm"
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {account.is_available ? (
                  <Globe
                    size={21}
                    className="mt-1 shrink-0 text-primary"
                  />
                ) : (
                  <EyeOff
                    size={21}
                    className="mt-1 shrink-0 text-muted"
                  />
                )}

                <div>
                  <h3 className="text-sm font-semibold">
                    Business visibility
                  </h3>

                  <p className="mt-1 text-sm text-muted">
                    {account.is_available
                      ? 'Published on BookEase'
                      : 'Hidden from the marketplace'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-label="Publish business"
                aria-checked={account.is_available}
                disabled={saving}
                onClick={toggleVisibility}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                  account.is_available
                    ? 'bg-primary'
                    : 'bg-surface-muted border border-border'
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full shadow-sm transition-transform ${
                    account.is_available
                      ? 'left-1 translate-x-5 bg-primary-foreground'
                      : 'left-1 bg-muted'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-start gap-3 rounded-card bg-surface-muted p-4">
              <Info
                size={18}
                className="mt-0.5 shrink-0 text-muted"
              />

              <p className="text-sm leading-relaxed text-muted">
                {account.is_available
                  ? 'Customers can discover your business and book available services.'
                  : 'Your business is hidden from customers. Existing appointments remain accessible, and you can publish your business again at any time.'}
              </p>
            </div>

            {account.outstanding_bookings > 0 && (
              <p className="text-sm text-muted">
                You have {account.outstanding_bookings} pending
                or confirmed appointment(s) to manage.
              </p>
            )}

            <div className="space-y-4 border-t border-border pt-5">
              <h3 className="text-sm font-semibold text-danger-text">
                Danger zone
              </h3>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-1 items-start gap-3">
                  <Trash2
                    size={21}
                    className="mt-1 shrink-0 text-danger-text"
                  />

                  <div>
                    <h4 className="text-sm font-semibold">
                      Delete provider account
                    </h4>

                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      Permanently close your account and remove
                      your public business listing.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={
                    saving || !account.can_close_account
                  }
                  onClick={() => setClosureOpen(true)}
                  className="rounded-button border border-red-300 px-4 py-2.5 text-sm font-semibold text-danger-text hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Delete account
                </button>
              </div>

              {!account.can_close_account && (
                <div className="rounded-card bg-surface-muted p-4">
                  <p className="text-sm font-semibold">
                    Account closure unavailable
                  </p>

                  <p className="mt-1 text-sm text-muted">
                    Resolve your {account.outstanding_bookings}
                    {' '}outstanding appointment(s) before
                    closing your account.
                  </p>

                  <Link
                    to="/provider/bookings"
                    className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
                  >
                    Manage appointments
                  </Link>
                </div>
              )}
            </div>

            {closureOpen && (
              <AccountClosureDialog
                account={account}
                onClose={() => setClosureOpen(false)}
              />
            )}

            {error && (
              <p
                role="alert"
                className="text-sm text-danger-text"
              >
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

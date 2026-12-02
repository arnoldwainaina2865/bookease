import BusinessDiscovery from '../../components/public/BusinessDiscovery'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useConfirm } from '../../hooks/useConfirm'


import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  Scissors,
  ArrowUpRight,
} from 'lucide-react'

import { getCurrentUser } from '../../services/authService'
import {
  getAvailableServices,
  getCustomerBookings,
  cancelCustomerBooking,
} from '../../services/customerApiService'

function CustomerDashboard() {
  const { confirm, dialogProps } = useConfirm()

  const user = getCurrentUser()

  const [bookings, setBookings] = useState([])
  const [totalBookings, setTotalBookings] = useState(null)
  const [totalServices, setTotalServices] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
const [cancellingBookingId, setCancellingBookingId] = useState(null)

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true)
        setError('')

        const [servicesData, bookingsData] = await Promise.all([
          getAvailableServices({ per_page: 1 }),
          getCustomerBookings({ per_page: 5 }),
        ])

        setTotalServices(servicesData.pagination?.total_services ?? null)
        setBookings(bookingsData.bookings || [])
        setTotalBookings(bookingsData.pagination?.total_bookings ?? null)
      } catch (err) {
        setError(
          err.response?.data?.message ||
          'Unable to load your dashboard. Please try again.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [])

  const handleCancelBooking = async (booking) => {
  const confirmed = await confirm({
    title: 'Cancel appointment?',
    message: `Are you sure you want to cancel your ${booking.service} appointment?`,
    confirmLabel: 'Cancel appointment',
    cancelLabel: 'Keep appointment',
    destructive: true,
  })

  if (!confirmed) return

  try {
    setCancellingBookingId(booking.id)
    setError('')
    setSuccessMessage('')

    const result = await cancelCustomerBooking(booking.id)

    setSuccessMessage(
      result.message || 'Booking cancelled successfully.'
    )

    const bookingsData = await getCustomerBookings({ per_page: 5 })
    setBookings(bookingsData.bookings || [])
        setTotalBookings(bookingsData.pagination?.total_bookings ?? null)
  } catch (err) {
    setError(
      err.response?.data?.message ||
      'Unable to cancel this booking. Please try again.'
    )
  } finally {
    setCancellingBookingId(null)
  }
}

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('en-KE', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getStatusStyle = (status) => {
    const styles = {
      pending: 'bg-warning-soft text-warning-text',
      confirmed: 'bg-success-soft text-success-text',
      completed: 'bg-surface-muted text-muted',
      cancelled: 'bg-danger-soft text-danger-text',
      rejected: 'bg-danger-soft text-danger-text',
    }

    return styles[status?.toLowerCase()] || 'bg-surface-muted text-foreground'
  }


  return (
    <div className="bg-background text-foreground">


      <div className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <section className="relative mb-5 isolate overflow-hidden rounded-card bg-[#193C2E] px-5 py-6 text-white sm:px-7 sm:py-7">

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 right-12 h-64 w-64 rounded-full bg-white/5"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
                Your next experience
              </p>

              <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                Welcome back, {user?.full_name?.split(' ')[0] || 'there'}.
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
                Discover local businesses and make time for yourself.
              </p>
            </div>

            <Link
              to="/services"
              className="inline-flex min-h-10 items-center gap-2 rounded-button border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              Discover services
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-button border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-text">
            {error}
          </div>
        )}
        {successMessage && (
  <div className="mb-6 rounded-button border border-success/30 bg-success-soft px-4 py-3 text-sm text-success-text">
    {successMessage}
  </div>
)}


        {/* Compact dashboard statistics */}
        <section
          aria-label="Your account statistics"
          className="mb-6 grid max-w-[480px] grid-cols-2 gap-3"
        >
          {[
            {
              label: 'Your bookings',
              value: totalBookings,
              icon: CalendarDays,
              to: '/customer/bookings',
            },
            {
              label: 'Available services',
              value: totalServices,
              icon: Scissors,
              to: '/services',
            },
          ].map(({ label, value, icon: Icon, to }) => (
            <Link
              key={label}
              to={to}
              className="group flex min-w-0 items-center gap-2.5 rounded-card border border-border bg-surface px-3 py-2.5 transition hover:border-primary hover:shadow-card sm:gap-3 sm:px-4"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary sm:h-10 sm:w-10">
                <Icon size={19} aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium leading-tight text-muted sm:text-xs">
                  {label}
                </p>

                <p className="mt-0.5 text-xl font-semibold leading-tight tabular-nums text-foreground">
                  {loading ? '—' : (value ?? '—')}
                </p>
              </div>

              <ArrowUpRight
                size={15}
                aria-hidden="true"
                className="hidden shrink-0 text-muted transition group-hover:text-primary sm:block"
              />
            </Link>
          ))}
        </section>

        <BusinessDiscovery />

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Recent appointments</h2>
              <p className="mt-1 text-sm text-muted">
                Keep track of your latest bookings.
              </p>
            </div>

            <Link
              to="/customer/bookings"
              className="text-sm font-medium text-primary hover:underline"
            >
              View all bookings
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-muted py-8">
              Loading appointments...
            </p>
          ) : bookings.length === 0 ? (
            <div className="bg-surface border border-border rounded-card p-8 text-center">
              <CalendarDays
                size={28}
                className="mx-auto text-muted mb-3"
              />

              <h3 className="font-medium">No appointments yet</h3>

              <p className="text-sm text-muted mt-2">
                Your bookings will appear here once you make a reservation.
              </p>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-card divide-y divide-border">
              {bookings.map((booking) => (
                <div
                  key={booking.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="font-medium">
                      {booking.service}
                    </h3>

                    <p className="text-sm text-muted mt-1">
                      {booking.provider}
                    </p>

                    <p className="text-xs text-muted mt-2">
                      {formatDate(booking.start_at)} at {formatTime(booking.start_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
  <span className="font-medium text-sm">
    KSh {Number(booking.total_price).toLocaleString('en-KE')}
  </span>

  <span
    className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${getStatusStyle(booking.status)}`}
  >
    {booking.status}
  </span>

  {['pending', 'confirmed'].includes(booking.status?.toLowerCase()) && (
    <button
      onClick={() => handleCancelBooking(booking)}
      disabled={cancellingBookingId === booking.id}
      className="px-3 py-1.5 rounded-button border border-danger/30 text-danger-text text-xs font-medium hover:bg-danger-soft disabled:opacity-50 disabled:cursor-not-allowed transition"
    >
      {cancellingBookingId === booking.id
        ? 'Cancelling...'
        : 'Cancel booking'}
    </button>
  )}
</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    <ConfirmDialog {...dialogProps} />
    </div>
  )
}

export default CustomerDashboard

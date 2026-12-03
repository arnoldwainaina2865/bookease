import { useEffect, useState } from 'react'
import {
  RefreshCw,
  MessageSquare,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import StarRating from './StarRating'

import {
  getProviderReviews,
  getPublicReviews,
} from '../../services/reviewService'

function formatDate(value) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Nairobi',
  })
}

export default function ReviewsPanel({ providerId }) {
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)

  const [result, setResult] = useState({
    data: null,
    error: '',
    requestKey: '',
  })

  const requestKey = `${providerId ?? 'private'}-${page}-${refreshKey}`

  useEffect(() => {
    let active = true

    const params = {
      page,
      per_page: 10,
    }

    const request = providerId != null
      ? getPublicReviews(providerId, params)
      : getProviderReviews(params)

    request
      .then((data) => {
        if (active) {
          setResult({
            data,
            error: '',
            requestKey,
          })
        }
      })
      .catch((err) => {
        if (active) {
          setResult({
            data: null,
            error:
              err.response?.data?.message ||
              'Unable to load reviews. Please try again.',
            requestKey,
          })
        }
      })

    return () => {
      active = false
    }
  }, [providerId, page, refreshKey, requestKey])

  const loading = result.requestKey !== requestKey

  const refresh = () => {
    setRefreshKey((current) => current + 1)
  }

  if (loading) {
    return (
      <div
        role="status"
        className="rounded-card border border-border bg-surface p-12 text-center"
      >
        <RefreshCw
          size={24}
          className="mx-auto animate-spin text-primary"
        />

        <p className="mt-3 text-sm text-muted">
          Loading customer reviews...
        </p>
      </div>
    )
  }

  if (result.error) {
    return (
      <div
        role="alert"
        className="rounded-card border border-border bg-surface p-8 text-center"
      >
        <p className="text-sm text-muted">
          {result.error}
        </p>

        <button
          type="button"
          onClick={refresh}
          className="mt-4 rounded-button bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Try again
        </button>
      </div>
    )
  }

  const summary = result.data?.summary || {}
  const reviews = result.data?.reviews || []
  const pagination = result.data?.pagination || {}

  const count = Number(summary.review_count || 0)
  const average = summary.average_rating

  const totalPages = Math.max(
    1,
    Number(pagination.total_pages || 1)
  )

  return (
    <div className="space-y-6">

      {/* Rating overview */}
      <section className="grid gap-5 lg:grid-cols-[1fr_1.5fr]">

        <article className="flex flex-col justify-center rounded-card border border-border bg-surface p-7">
          <p className="text-sm font-medium text-muted">
            Overall customer rating
          </p>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-heading text-5xl font-bold text-foreground">
              {average != null
                ? Number(average).toFixed(1)
                : '—'}
            </span>

            <span className="text-sm text-muted">
              / 5
            </span>
          </div>

          <div className="mt-4">
            <StarRating
              rating={Number(average || 0)}
              size={23}
            />
          </div>

          <p className="mt-4 text-sm text-muted">
            Based on {count} {count === 1 ? 'review' : 'reviews'}
          </p>
        </article>

        {/* Rating distribution */}
        <article className="rounded-card border border-border bg-surface p-7">
          <h3 className="font-semibold text-foreground">
            Rating breakdown
          </h3>

          <div className="mt-5 space-y-4">
            {[5, 4, 3, 2, 1].map((rating) => {
              const total = Number(
                summary.rating_distribution?.[rating] || 0
              )

              const percentage = count
                ? Math.round((total / count) * 100)
                : 0

              return (
                <div
                  key={rating}
                  className="flex items-center gap-3"
                >
                  <span className="w-12 shrink-0 text-xs font-medium">
                    {rating} stars
                  </span>

                  <div
                    role="meter"
                    aria-label={`${rating} star reviews`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percentage}
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  <span className="w-8 text-right text-xs tabular-nums text-muted">
                    {total}
                  </span>
                </div>
              )
            })}
          </div>
        </article>
      </section>

      {/* Customer feedback */}
      <section className="overflow-hidden rounded-card border border-border bg-surface">

        <header className="flex items-center justify-between gap-3 border-b border-border p-5 sm:p-6">
          <div>
            <h3 className="font-semibold text-foreground">
              Customer feedback
            </h3>

            <p className="mt-1 text-sm text-muted">
              Reviews from completed appointments.
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            aria-label="Refresh reviews"
            className="rounded-button border border-border p-2.5 text-muted hover:bg-surface-muted"
          >
            <RefreshCw size={17} />
          </button>
        </header>

        {reviews.length === 0 ? (
          <div className="p-12 text-center">
            <MessageSquare
              size={30}
              className="mx-auto text-muted"
            />

            <p className="mt-4 font-medium">
              No reviews yet
            </p>

            <p className="mt-2 text-sm text-muted">
              Customer feedback will appear here after
              completed appointments are reviewed.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {reviews.map((review) => {
              const name =
                review.customer_name ||
                review.customer?.full_name ||
                review.customer?.name ||
                'BookEase customer'

              const service =
                review.service_name ||
                review.service?.name

              const initials = name
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase()

              return (
                <article
                  key={review.id}
                  className="p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">

                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                        {initials}
                      </div>

                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold">
                          {name}
                        </p>

                        {service && (
                          <p className="mt-1 text-xs text-muted">
                            {service}
                          </p>
                        )}

                        <p className="mt-1 text-xs text-muted">
                          {formatDate(review.created_at)}
                        </p>
                      </div>
                    </div>

                    <StarRating
                      rating={review.rating}
                      size={17}
                    />
                  </div>

                  {review.comment && (
                    <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-foreground">
                      {review.comment}
                    </p>
                  )}

                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary">
                    <BadgeCheck size={14} />
                    Verified appointment
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <footer className="flex items-center justify-between gap-3 border-t border-border p-5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="inline-flex items-center gap-1 rounded-button border border-border px-3 py-2 text-sm disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <span className="text-xs text-muted">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="inline-flex items-center gap-1 rounded-button border border-border px-3 py-2 text-sm disabled:opacity-40"
            >
              Next
              <ChevronRight size={16} />
            </button>
          </footer>
        )}
      </section>
    </div>
  )
}

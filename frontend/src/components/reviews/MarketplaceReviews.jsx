import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  RefreshCw,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import PublicReviewCard from './PublicReviewCard'
import {
  getMarketplaceReviews,
} from '../../services/reviewService'

export default function MarketplaceReviews({
  preview = false,
}) {
  const [page, setPage] = useState(1)
  const [rating, setRating] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [result, setResult] = useState({
    key: '',
    data: null,
    error: '',
  })

  const requestKey =
    `${page}-${rating}-${refreshKey}-${preview}`

  useEffect(() => {
    const controller = new AbortController()

    getMarketplaceReviews(
      {
        page,
        per_page: preview ? 6 : 9,
        ...(rating ? { rating } : {}),
      },
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({
            key: requestKey,
            data,
            error: '',
          })
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setResult({
            key: requestKey,
            data: null,
            error:
              err.response?.data?.message ||
              'Unable to load customer reviews.',
          })
        }
      })

    return () => controller.abort()
  }, [page, rating, preview, requestKey])

  const loading = result.key !== requestKey
  const reviews = result.data?.reviews || []
  const pagination = result.data?.pagination || {}

  const refresh = () => {
    setRefreshKey((current) => current + 1)
  }

  return (
    <div className="space-y-6">

      {!preview && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-border bg-surface p-4">
          <label className="flex items-center gap-3 text-sm font-medium">
            Filter by rating

            <select
              value={rating}
              onChange={(event) => {
                setRating(event.target.value)
                setPage(1)
              }}
              className="rounded-input border border-border bg-background px-4 py-2.5 text-sm"
            >
              <option value="">All ratings</option>

              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} {value === 1 ? 'star' : 'stars'}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={refresh}
            aria-label="Refresh reviews"
            className="rounded-button border border-border p-2.5 hover:bg-surface-muted"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      )}

      {loading ? (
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
      ) : result.error ? (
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
      ) : reviews.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-12 text-center">
          <MessageSquare
            size={30}
            className="mx-auto text-muted"
          />

          <p className="mt-4 font-semibold">
            No reviews found
          </p>

          <p className="mt-2 text-sm text-muted">
            {rating
              ? 'Try selecting a different rating.'
              : 'Customer reviews will appear here as they are submitted.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {reviews.map((review) => (
            <PublicReviewCard
              key={review.id}
              review={review}
            />
          ))}
        </div>
      )}

      {preview ? (
        <div className="pt-4 text-center">
          <Link
            to="/reviews"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold transition hover:border-primary"
          >
            View all customer reviews
            <ArrowUpRight size={18} />
          </Link>
        </div>
      ) : !loading &&
        !result.error &&
        pagination.total_pages > 1 && (
        <div className="flex items-center justify-between gap-3">

          <button
            type="button"
            disabled={!pagination.has_previous}
            onClick={() => setPage((value) => value - 1)}
            className="inline-flex items-center gap-1 rounded-button border border-border px-4 py-2 text-sm disabled:opacity-40"
          >
            <ChevronLeft size={17} />
            Previous
          </button>

          <span className="text-sm text-muted">
            Page {page} of {pagination.total_pages}
          </span>

          <button
            type="button"
            disabled={!pagination.has_next}
            onClick={() => setPage((value) => value + 1)}
            className="inline-flex items-center gap-1 rounded-button border border-border px-4 py-2 text-sm disabled:opacity-40"
          >
            Next
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </div>
  )
}

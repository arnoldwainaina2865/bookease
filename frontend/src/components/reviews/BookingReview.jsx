import { toast } from 'react-toastify'
import { useState } from 'react'
import {
  MessageSquare,
  Pencil,
  LoaderCircle,
} from 'lucide-react'

import StarRating from './StarRating'

import {
  createReview,
  updateReview,
} from '../../services/reviewService'

function BookingReview({ booking, onUpdated }) {
  const review = booking.review

  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(review?.rating || 0)
  const [comment, setComment] = useState(review?.comment || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!booking.can_review && !review) return null

  const startEditing = () => {
    setRating(review?.rating || 0)
    setComment(review?.comment || '')
    setError('')
    setEditing(true)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (loading) return

    if (rating < 1 || rating > 5) {
      setError('Please select a star rating.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const data = {
        rating,
        comment: comment.trim() || null,
      }

      const response = review
        ? await updateReview(review.id, data)
        : await createReview({
            ...data,
            booking_id: booking.id,
          })

      onUpdated(
        booking.id,
        response.review,
        response.message
      )

      setEditing(false)

      if (review) {
        toast.success('Your review has been updated successfully.')
      } else {
        toast.success(
          'Thank you for your feedback! Your review helps other customers make informed decisions.'
        )
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to save your review. Please try again.'

      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }


  return (
    <section className="mt-5 border-t border-border pt-5">
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-button bg-danger-soft p-3 text-sm text-danger-text"
        >
          {error}
        </p>
      )}

      {editing ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-card bg-surface-muted p-5"
        >
          <div>
            <h4 className="font-semibold text-foreground">
              {review ? 'Edit your review' : 'How was your appointment?'}
            </h4>

            <p className="mt-1 text-sm text-muted">
              Your rating and feedback will appear publicly.
            </p>
          </div>

          <StarRating
            rating={rating}
            onChange={setRating}
            disabled={loading}
            size={27}
          />

          <label className="block">
            <span className="mb-2 block text-sm font-medium">
              Your experience (optional)
            </span>

            <textarea
              rows={4}
              maxLength={1000}
              value={comment}
              disabled={loading}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Tell others about your appointment..."
              className="w-full resize-y rounded-button border border-border bg-surface p-3 text-sm text-foreground outline-none focus:border-primary"
            />
          </label>

          <p className="text-right text-xs text-muted">
            {comment.length}/1000
          </p>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setEditing(false)
                setError('')
              }}
              className="rounded-button border border-border px-4 py-2.5 text-sm font-medium"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || !rating}
              className="inline-flex items-center gap-2 rounded-button bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {loading && (
                <LoaderCircle size={16} className="animate-spin" />
              )}

              {loading
                ? 'Saving...'
                : review
                  ? 'Save changes'
                  : 'Submit review'}
            </button>
          </div>
        </form>
      ) : review ? (
        <div className="rounded-card bg-surface-muted p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-foreground">
              Your review
            </h4>

            <StarRating rating={review.rating} size={17} />
          </div>

          {review.comment && (
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">
              {review.comment}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={startEditing}
              disabled={loading}
              className="inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              <Pencil size={15} />
              Edit review
            </button>

            
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              How was your appointment?
            </h4>

            <p className="mt-1 text-xs text-muted">
              Share your experience with this business.
            </p>
          </div>

          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-2 rounded-button border border-primary/30 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary-soft"
          >
            <MessageSquare size={16} />
            Leave a review
          </button>
        </div>
      )}
    </section>
  )
}

export default BookingReview

import { Link } from 'react-router-dom'
import {
  BadgeCheck,
  ArrowUpRight,
} from 'lucide-react'

import StarRating from './StarRating'

export default function PublicReviewCard({ review }) {
  const name = review.customer_name || 'BookEase customer'

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  const date = new Date(review.created_at)

  return (
    <article className="flex h-full flex-col rounded-card border border-border bg-surface p-6 transition hover:border-primary/40">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <StarRating
          rating={review.rating}
          size={19}
        />

        <span className="text-xs text-muted">
          {!Number.isNaN(date.getTime()) &&
            date.toLocaleDateString('en-KE', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'Africa/Nairobi',
            })}
        </span>
      </div>

      <div className="flex-1 py-6">
        {review.comment ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">
            {review.comment}
          </p>
        ) : (
          <p className="text-sm italic text-muted">
            Rated {review.rating} out of 5 stars.
          </p>
        )}
      </div>

      <div className="border-t border-border pt-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
            {initials}
          </div>

          <div>
            <p className="text-sm font-semibold">
              {name}
            </p>

            <p className="mt-1 text-xs text-muted">
              {review.service_name}
            </p>
          </div>
        </div>

        <Link
          to={`/businesses/${review.provider_id}`}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          {review.business_name}
          <ArrowUpRight size={15} />
        </Link>

        <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-primary">
          <BadgeCheck size={15} />
          Verified appointment
        </div>
      </div>
    </article>
  )
}

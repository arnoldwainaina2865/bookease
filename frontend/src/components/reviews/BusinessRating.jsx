import { Star } from 'lucide-react'

export default function BusinessRating({
  average,
  count = 0,
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sm">
      <Star
        size={16}
        aria-hidden="true"
        className={
          count > 0
            ? 'fill-amber-400 text-amber-400'
            : 'text-current opacity-50'
        }
      />

      {count > 0 && average != null ? (
        <>
          <span className="font-semibold">
            {Number(average).toFixed(1)}
          </span>

          <span className="opacity-70">
            ({count} {count === 1 ? 'review' : 'reviews'})
          </span>
        </>
      ) : (
        <span className="text-xs opacity-70">
          No reviews yet
        </span>
      )}
    </span>
  )
}

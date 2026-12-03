import { Star } from 'lucide-react'

const descriptions = [
  'Select a rating',
  'Poor',
  'Fair',
  'Good',
  'Very good',
  'Excellent',
]

function StarRating({
  rating = 0,
  onChange,
  disabled = false,
  size = 20,
}) {
  const interactive = typeof onChange === 'function'

  return (
    <div>
      <div
        className="flex items-center gap-1.5"
        role={interactive ? 'group' : 'img'}
        aria-label={
          interactive
            ? 'Select your rating'
            : `${rating} out of 5 stars`
        }
      >
        {[1, 2, 3, 4, 5].map((value) => {
          const star = (
            <Star
              size={size}
              aria-hidden="true"
              className={
                value <= Math.round(rating)
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-muted/40'
              }
            />
          )

          return interactive ? (
            <button
              key={value}
              type="button"
              disabled={disabled}
              aria-label={`${value} out of 5 stars`}
              aria-pressed={rating === value}
              onClick={() => onChange(value)}
              className="rounded-button p-1.5 transition hover:scale-110 disabled:opacity-60"
            >
              {star}
            </button>
          ) : (
            <span key={value}>{star}</span>
          )
        })}
      </div>

      {interactive && (
        <p className="mt-2 text-xs text-muted">
          {descriptions[rating]}
        </p>
      )}
    </div>
  )
}

export default StarRating

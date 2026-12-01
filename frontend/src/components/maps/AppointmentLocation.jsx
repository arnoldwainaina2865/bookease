import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  MapPin,
  Navigation,
  Store,
  Map,
} from 'lucide-react'

import { hasCoordinates } from './mapUtils'

const BusinessMap = lazy(() => import('./BusinessMap'))

export default function AppointmentLocation({
  provider,
  compact = false,
  allowDirections = true,
}) {
  const [showMap, setShowMap] = useState(false)

  if (!provider) return null

  const available = provider.is_available !== false

  const mapped =
    available &&
    allowDirections &&
    hasCoordinates(provider)

  const displayMap = mapped && (!compact || showMap)

  const directionsUrl = mapped
    ? `https://www.google.com/maps/dir/?api=1&destination=${provider.latitude},${provider.longitude}`
    : ''

  const actionClass =
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-button border border-border px-4 py-2 text-sm font-medium transition hover:bg-surface-muted'

  return (
    <section
      aria-label="Appointment location"
      className="min-w-0 space-y-4 rounded-card border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <MapPin size={21} />
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">
            Appointment location
          </h3>

          <p className="mt-1 break-words text-sm font-medium">
            {provider.business_name}
          </p>

          <p className="mt-1 break-words text-sm text-muted">
            {provider.location || 'Business address unavailable'}
          </p>
        </div>
      </div>

      {!available ? (
        <p className="text-xs leading-relaxed text-muted">
          This business is currently unavailable.
        </p>
      ) : allowDirections && !mapped ? (
        <p className="text-xs leading-relaxed text-muted">
          This business has not published an exact map pin.
          Please confirm the location before travelling.
        </p>
      ) : null}

      {displayMap && (
        <div className="relative isolate overflow-hidden rounded-card border border-border">
          <Suspense
            fallback={
              <div
                role="status"
                className="flex h-[240px] items-center justify-center bg-surface-muted text-sm text-muted"
              >
                Loading appointment map...
              </div>
            }
          >
            <BusinessMap
              key={`${provider.id}:${provider.latitude}:${provider.longitude}`}
              businesses={[provider]}
              height="240px"
            />
          </Suspense>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {mapped && (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-button bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
          >
            <Navigation size={16} />
            Get directions
          </a>
        )}

        {available && provider.id && (
          <Link
            to={`/businesses/${provider.id}`}
            className={actionClass}
          >
            <Store size={16} />
            View business
          </Link>
        )}

        {compact && mapped && (
          <button
            type="button"
            aria-expanded={showMap}
            onClick={() => setShowMap((previous) => !previous)}
            className={actionClass}
          >
            <Map size={16} />
            {showMap ? 'Hide map' : 'Show map'}
          </button>
        )}
      </div>
    </section>
  )
}

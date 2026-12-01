import { lazy, Suspense, useMemo } from 'react'
import { MapPin, Navigation } from 'lucide-react'
import { hasCoordinates } from './mapUtils'

const BusinessMap = lazy(() => import('./BusinessMap'))

export default function PublicBusinessLocation({ provider }) {
  const businesses = useMemo(
    () => provider ? [provider] : [],
    [provider]
  )

  const mapped = hasCoordinates(provider)

  if (!provider) return null

  return (
    <section
      aria-labelledby="business-location-heading"
      className="mx-auto max-w-7xl px-5 py-10 lg:px-8"
    >
      <div className="overflow-hidden rounded-[24px] border border-border bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Find us
            </p>

            <h2
              id="business-location-heading"
              className="mt-2 font-heading text-2xl font-bold"
            >
              Business location
            </h2>

            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <MapPin size={18} className="shrink-0 text-primary" />
              {provider.location}
            </p>
          </div>

          {mapped && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${provider.latitude},${provider.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
            >
              <Navigation size={17} />
              Get directions
            </a>
          )}
        </div>

        <div className="px-4 pb-4 sm:px-6 sm:pb-6">
          {mapped ? (
            <Suspense
              fallback={
                <div
                  role="status"
                  className="flex h-[380px] items-center justify-center rounded-card bg-surface-muted text-sm text-muted"
                >
                  Loading business map...
                </div>
              }
            >
              <BusinessMap
                businesses={businesses}
                height="380px"
              />
            </Suspense>
          ) : (
            <div className="rounded-card border border-border bg-surface-muted p-8 text-center">
              <MapPin size={30} className="mx-auto text-muted" />

              <p className="mt-3 font-medium">
                Exact map location not available
              </p>

              <p className="mt-2 text-sm text-muted">
                This business has not published its map pin yet.
                You can still browse its services and book an
                appointment.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

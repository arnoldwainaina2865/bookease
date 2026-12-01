import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, ArrowUpRight, Navigation } from 'lucide-react'

import BusinessMap from './BusinessMap'
import { hasCoordinates } from './mapUtils'

export default function MarketplaceMap({ services }) {
  const businesses = useMemo(() => {
    const unique = new Map()

    for (const service of services) {
      const provider = service.provider

      if (!provider?.id) continue

      if (!unique.has(provider.id)) {
        unique.set(provider.id, {
          ...provider,
          matchingServices: 0,
          minimumPrice: Infinity,
        })
      }

      const business = unique.get(provider.id)

      business.matchingServices += 1

      const price = Number(service.price)

      if (Number.isFinite(price)) {
        business.minimumPrice = Math.min(
          business.minimumPrice,
          price
        )
      }
    }

    return Array.from(unique.values())
  }, [services])

  const mappedBusinesses = useMemo(
    () => businesses.filter(hasCoordinates),
    [businesses]
  )

  const unmappedCount =
    businesses.length - mappedBusinesses.length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface-muted px-5 py-4">
        <p role="status" className="flex items-center gap-2 text-sm font-medium">
          <MapPin size={18} className="text-primary" />

          {mappedBusinesses.length} of {businesses.length}
          {' businesses mapped on this page'}
        </p>

        <p className="text-xs text-muted">
          Showing current filtered results
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="space-y-3 lg:max-h-[540px] lg:overflow-y-auto lg:pr-2">
          {businesses.map((business) => (
            <article
              key={business.id}
              className="rounded-card border border-border bg-surface p-5 transition hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-primary">
                    {business.category}
                  </p>

                  <Link
                    to={`/businesses/${business.id}`}
                    className="mt-1 block font-heading font-bold hover:text-primary"
                  >
                    {business.business_name}
                  </Link>
                </div>

                <Link
                  to={`/businesses/${business.id}`}
                  aria-label={`View ${business.business_name}`}
                  className="shrink-0 rounded-button border border-border p-2 hover:bg-surface-muted"
                >
                  <ArrowUpRight size={18} />
                </Link>
              </div>

              <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                <MapPin size={15} className="shrink-0" />
                {business.location}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted">
                  {business.matchingServices} matching
                  {business.matchingServices === 1
                    ? ' service'
                    : ' services'}
                </span>

                {Number.isFinite(business.minimumPrice) && (
                  <span className="font-semibold text-primary">
                    From KSh {business.minimumPrice.toLocaleString('en-KE')}
                  </span>
                )}
              </div>

              <div className="mt-4 border-t border-border pt-4">
                {hasCoordinates(business) ? (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  >
                    <Navigation size={15} />
                    Get directions
                  </a>
                ) : (
                  <p className="text-xs text-muted">
                    Exact map location not published
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>

        {mappedBusinesses.length > 0 ? (
          <BusinessMap
            businesses={mappedBusinesses}
            height="540px"
          />
        ) : (
          <div className="flex min-h-[350px] flex-col items-center justify-center rounded-card border border-border bg-surface-muted p-8 text-center">
            <MapPin size={42} className="text-muted" />

            <h3 className="mt-5 font-heading text-xl font-bold">
              No mapped businesses yet
            </h3>

            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
              Businesses matching your filters have not
              published their exact locations. You can
              still visit their profiles and book services.
            </p>
          </div>
        )}
      </div>

      {unmappedCount > 0 && (
        <p className="text-xs leading-relaxed text-muted">
          {unmappedCount} matching
          {unmappedCount === 1 ? ' business has' : ' businesses have'}
          {' not published an exact map location.'}
        </p>
      )}
    </div>
  )
}

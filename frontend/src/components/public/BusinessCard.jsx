import BusinessRating from '../reviews/BusinessRating'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  MapPin,
  BriefcaseBusiness,
} from 'lucide-react'

import BusinessImage from './BusinessImage'

export default function BusinessCard({ business }) {
  const serviceCount = business.total_services ?? 0

  return (
    <Link
      to={`/businesses/${business.id}`}
      aria-label={`View ${business.business_name}`}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-card border border-border bg-surface transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-card motion-reduce:transform-none motion-reduce:transition-none"
    >
      <div className="relative h-48 overflow-hidden bg-primary-soft">
        <BusinessImage
          provider={business}
          kind="cover"
          className="h-full w-full transition duration-500 group-hover:scale-105 motion-reduce:transform-none"
        />

        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/40 to-transparent" />

        <div className="absolute bottom-4 left-4">
          <BusinessImage
            provider={business}
            className="h-16 w-16 rounded-xl border-2 border-white bg-white shadow-lg"
          />
        </div>

        <div className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-surface text-foreground shadow-sm">
          <ArrowUpRight size={18} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          {business.category}
        </p>

        <h3 className="mt-2 flex items-start gap-2 text-lg font-bold">
          <span>{business.business_name}</span>

          {business.is_verified && (
            <BadgeCheck
              size={19}
              className="mt-1 shrink-0 text-primary"
              aria-label="Verified business"
            />
          )}
        </h3>

        <div className="mt-3">
          <BusinessRating
            average={business.average_rating}
            count={business.review_count}
          />
        </div>

        <p className="mt-3 flex items-start gap-2 text-sm text-muted">
          <MapPin size={16} className="mt-0.5 shrink-0" />
          <span>{business.location}</span>
        </p>

        <p className="mb-5 mt-3 line-clamp-2 text-sm leading-6 text-muted">
          {business.description || 'Explore this business and its available services.'}
        </p>

        <div className="mt-auto border-t border-border pt-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <BriefcaseBusiness size={13} />
                Services
              </p>

              <p className="mt-1 font-semibold">
                {serviceCount} available
              </p>
            </div>

            <div>
              <p className="text-xs text-muted">
                Starting from
              </p>

              <p className="mt-1 font-semibold text-primary">
                {business.starting_price != null
                  ? `KSh ${Number(business.starting_price).toLocaleString('en-KE')}`
                  : 'Not available'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex min-h-11 items-center justify-center gap-2 rounded-button bg-primary px-4 text-sm font-semibold text-primary-foreground transition group-hover:bg-primary-hover">
            View business
            <ArrowUpRight size={16} />
          </div>
        </div>
      </div>
    </Link>
  )
}

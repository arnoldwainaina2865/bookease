import BusinessRating from '../reviews/BusinessRating'
import ServiceImage from './ServiceImage'
import BusinessImage from './BusinessImage'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  Clock3,
  MapPin,
} from 'lucide-react'

import {
  getCurrentUser,
  isAuthenticated,
} from '../../services/authService'

export default function ServiceCard({ service }) {
  const provider = service.provider
  const user = getCurrentUser()
  const authenticated = isAuthenticated()

  const bookingUrl = `/customer/book?serviceId=${service.id}`

  const destination = authenticated && user?.role === 'customer'
    ? bookingUrl
    : `/login?role=customer&serviceId=${service.id}`

  const providerAccount =
    authenticated && user?.role === 'provider'

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[24px] border border-border bg-surface shadow-sm transition duration-300 hover:shadow-lg">

      <div className="relative overflow-hidden bg-surface-muted">
        <ServiceImage
          service={service}
          className="aspect-[4/3] w-full transition duration-500 group-hover:scale-105 motion-reduce:transform-none"
        />

        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
          <Clock3 size={14} aria-hidden="true" />
          {service.duration_minutes} min
        </span>
      </div>

      <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3">
        <BusinessImage
          provider={provider}
          className="h-10 w-10 shrink-0 rounded-xl border border-border bg-primary-soft"
        />

        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Link
              to={`/businesses/${provider.id}`}
              className="hover:text-primary hover:underline"
            >
              {provider.business_name}
            </Link>
            {provider.is_verified && (
              <BadgeCheck
                size={18}
                className="shrink-0 text-primary"
                aria-label="Verified provider"
              />
            )}
          </p>

          <p className="mt-1 text-xs text-muted">
            {provider.category}
          </p>

          <div className="mt-1.5">
            <BusinessRating
              average={provider.average_rating}
              count={provider.review_count}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h2 className="font-heading text-xl font-bold tracking-tight">
          {service.name}
        </h2>

        <p className="mt-2 flex-1 text-sm leading-6 text-muted">
          {service.description || 'Contact the provider for more information.'}
        </p>

        <div className="mt-4 space-y-2 text-sm text-muted">
          <div className="flex items-center gap-2">
            <MapPin size={17} className="shrink-0" />
            {provider.location}
          </div>

        </div>

        <div className="mt-4 border-t border-border pt-4">
          <p className="text-xs text-muted">Service price</p>

          <p className="mt-1 font-heading text-2xl font-bold text-primary">
            KSh {Number(service.price).toLocaleString('en-KE')}
          </p>

          {providerAccount ? (
            <p className="mt-4 rounded-xl bg-surface-muted p-3 text-center text-xs text-muted">
              Sign in as a customer to book.
            </p>
          ) : (
            <Link
              to={destination}
              className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
            >
              Book appointment
              <ArrowUpRight size={17} />
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

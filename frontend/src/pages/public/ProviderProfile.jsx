import BusinessRating from '../../components/reviews/BusinessRating'
import ReviewsPanel from '../../components/reviews/ReviewsPanel'
import BusinessImage from '../../components/public/BusinessImage'
import PublicBusinessLocation from '../../components/maps/PublicBusinessLocation'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Clock3,
} from 'lucide-react'

import api from '../../services/api'
import DiscoveryLayout from '../../components/layout/DiscoveryLayout'
import ServiceCard from '../../components/public/ServiceCard'

const days = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday',
  'Friday', 'Saturday', 'Sunday',
]

function ProviderDetails({ providerId }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api.get(`/services/providers/${providerId}`, {
      signal: controller.signal,
    })
      .then((response) => setData(response.data))
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            'Unable to load this business.'
          )
        }
      })

    return () => controller.abort()
  }, [providerId])

  if (error || !data) {
    return (
      <section className="mx-auto min-h-[60vh] max-w-7xl px-5 py-20">
        <Link to="/services" className="text-sm font-semibold text-primary">
          Back to marketplace
        </Link>
        <p role={error ? 'alert' : 'status'} className="mt-8 text-muted">
          {error || 'Loading business profile...'}
        </p>
      </section>
    )
  }

  const { provider, services, business_hours: hours } = data

  return (
    <>
      <section className="border-b border-border bg-surface-muted">
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
          <Link
            to="/services"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-primary"
          >
            <ArrowLeft size={17} />
            Back to marketplace
          </Link>

          <div className="mt-8 overflow-hidden rounded-[32px] border border-border bg-surface shadow-sm">
            <div className="relative flex min-h-72 items-end overflow-hidden bg-[#193C2E] p-8 text-white sm:p-12">
              {provider.cover_url && (
                <>
                  <BusinessImage
                    provider={provider}
                    kind="cover"
                    eager
                    className="absolute inset-0 h-full w-full"
                  />

                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/25"
                  />
                </>
              )}

              <div aria-hidden="true" className="absolute -right-16 -top-24 h-96 w-96 rounded-full border border-white/10 bg-white/5" />

              <div className="relative">
                <BusinessImage
                  provider={provider}
                  eager
                  className="mb-6 h-20 w-20 rounded-2xl border border-white/30 bg-white shadow-lg"
                />

                <p className="text-sm font-medium text-white/70">
                  {provider.category}
                </p>

                <h1 className="mt-3 max-w-3xl font-heading text-3xl font-extrabold tracking-tight sm:text-5xl">
                  {provider.business_name}
                </h1>

                <div className="mt-5 flex flex-wrap items-center gap-5 text-sm">
                  <span className="flex items-center gap-2">
                    <MapPin size={17} />
                    {provider.location}
                  </span>

                  <a
                    href="#business-reviews"
                    className="hover:underline"
                  >
                    <BusinessRating
                      average={provider.average_rating}
                      count={provider.review_count}
                    />
                  </a>

                  {provider.is_verified && (
                    <span className="flex items-center gap-2">
                      <BadgeCheck size={18} />
                      Verified business
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-6 sm:px-10">
              <p className="text-sm text-muted">
                {provider.total_services} available services
              </p>

              <a href="#business-services" className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
                Explore services
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-5 py-14 lg:grid-cols-[1.5fr_1fr] lg:px-8">
        <article className="rounded-[24px] border border-border bg-surface p-7 sm:p-9">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            Get to know us
          </p>

          <h2 className="mt-4 font-heading text-3xl font-bold">
            About the business
          </h2>

          <p className="mt-5 whitespace-pre-line leading-8 text-muted">
            {provider.description || 'This business has not added a description yet.'}
          </p>

          <div className="mt-8 flex items-center gap-3 rounded-2xl bg-surface-muted p-5">
            <MapPin size={22} className="shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Business location</p>
              <p className="mt-1 text-sm text-muted">{provider.location}</p>
            </div>
          </div>
        </article>

        <aside className="rounded-[24px] border border-border bg-surface p-7">
          <div className="flex items-center gap-3">
            <Clock3 size={22} className="text-primary" />
            <h2 className="font-heading text-xl font-bold">
              Business hours
            </h2>
          </div>

          <div className="mt-5 divide-y divide-border">
            {days.map((day, index) => {
              const row = hours.find((item) => item.day_of_week === index)

              return (
                <div key={day} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>{day}</span>
                  <span className={row?.is_closed ? 'text-danger-text' : 'text-muted'}>
                    {!row
                      ? 'Not configured'
                      : row.is_closed
                        ? 'Closed'
                        : `${row.opening_time} – ${row.closing_time}`}
                  </span>
                </div>
              )
            })}
          </div>

          <p className="mt-4 text-xs leading-5 text-muted">
            East Africa Time (EAT). Actual appointment availability
            is checked when booking.
          </p>
        </aside>
      </section>

      <section id="business-services" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-20 lg:px-8">
        <h2 className="font-heading text-3xl font-bold">
          Available services
        </h2>

        <p className="mt-3 text-muted">
          Find the right service and request an appointment.
        </p>

        {services.length ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-border p-8 text-muted">
            This business has no available services.
          </p>
        )}
      </section>

      <section
        id="business-reviews"
        className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-16 lg:px-8"
      >
        <h2 className="font-heading text-3xl font-bold">
          Customer reviews
        </h2>

        <p className="mt-3 text-muted">
          Discover what customers say about this business.
        </p>

        <div className="mt-8">
          <ReviewsPanel
            key={provider.id}
            providerId={provider.id}
          />
        </div>
      </section>

      <PublicBusinessLocation provider={provider} />
    </>
  )
}

export default function ProviderProfile() {
  const { providerId } = useParams()

  return (
    <DiscoveryLayout>
      <ProviderDetails key={providerId} providerId={providerId} />
    </DiscoveryLayout>
  )
}

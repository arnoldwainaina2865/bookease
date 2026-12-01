import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  MapPin,
  Store,
  Map,
} from 'lucide-react'

import { getPublicServices } from '../../services/marketplaceService'
import Reveal from './Reveal'

export default function FeaturedBusinesses() {
  const [businesses, setBusinesses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadBusinesses() {
      try {
        const data = await getPublicServices({
          page: 1,
          perPage: 50,
          signal: controller.signal,
        })

        const providers = new MapConstructor()

        for (const service of data.services || []) {
          const provider = service.provider

          if (!provider?.id) continue

          if (!providers.has(provider.id)) {
            providers.set(provider.id, {
              ...provider,
              services: [],
            })
          }

          providers.get(provider.id).services.push(service)
        }

        if (!controller.signal.aborted) {
          setBusinesses(
            Array.from(providers.values()).slice(0, 3)
          )
        }
      } catch {
        if (!controller.signal.aborted) {
          setError(true)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadBusinesses()

    return () => controller.abort()
  }, [])

  return (
    <section
      id="discover-businesses"
      className="border-y border-border bg-surface py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                Discover local businesses
              </p>

              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                Your next favourite place.
              </h2>

              <p className="mt-4 max-w-xl leading-7 text-muted">
                Meet businesses on BookEase, explore their
                services and find your next experience.
              </p>
            </div>

            <Link
              to="/services?view=map"
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-background px-5 text-sm font-semibold transition hover:border-primary"
            >
              <Map size={18} />
              Explore map
            </Link>
          </div>
        </Reveal>

        {loading ? (
          <p role="status" className="mt-10 text-sm text-muted">
            Discovering businesses...
          </p>
        ) : error ? (
          <p className="mt-10 text-sm text-muted">
            Businesses could not be loaded. Please visit the marketplace.
          </p>
        ) : businesses.length === 0 ? (
          <p className="mt-10 text-sm text-muted">
            New businesses will appear here as they join BookEase.
          </p>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {businesses.map((business, index) => (
              <Reveal key={business.id} delay={index * 0.08}>
                <article className="flex h-full flex-col overflow-hidden rounded-[24px] border border-border bg-background transition hover:shadow-elevated">

                  <div className="relative flex h-36 items-center justify-center overflow-hidden bg-[#193C2E]">
                    <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/15" />

                    <div className="rounded-2xl border border-white/20 bg-white/10 p-5 text-white backdrop-blur-md">
                      <Store size={34} strokeWidth={1.5} />
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {business.category}
                    </p>

                    <h3 className="mt-3 flex items-center gap-2 text-xl font-bold">
                      {business.business_name}

                      {business.is_verified && (
                        <BadgeCheck
                          size={20}
                          className="shrink-0 text-primary"
                          aria-label="Verified business"
                        />
                      )}
                    </h3>

                    <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                      <MapPin size={16} className="shrink-0" />
                      {business.location}
                    </p>

                    <div className="my-5 flex-1 space-y-3 border-t border-border pt-5">
                      {business.services.slice(0, 2).map((service) => (
                        <div
                          key={service.id}
                          className="flex justify-between gap-3 text-sm"
                        >
                          <span>{service.name}</span>

                          <span className="shrink-0 font-semibold text-primary">
                            KSh {Number(service.price).toLocaleString('en-KE')}
                          </span>
                        </div>
                      ))}
                    </div>

                    <Link
                      to={`/businesses/${business.id}`}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
                    >
                      View business
                      <ArrowUpRight size={17} />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}

        <div className="mt-10 text-center">
          <Link
            to="/services"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-background px-6 text-sm font-semibold hover:border-primary"
          >
            Explore all businesses and services
            <ArrowUpRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  )
}

const MapConstructor = globalThis.Map

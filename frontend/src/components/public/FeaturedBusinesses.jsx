import BusinessCard from './BusinessCard'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Map,
} from 'lucide-react'

import { getPublicBusinesses } from '../../services/marketplaceService'
import Reveal from './Reveal'

export default function FeaturedBusinesses() {
  const [businesses, setBusinesses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadBusinesses() {
      try {
        const data = await getPublicBusinesses({
          page: 1,
          perPage: 3,
          signal: controller.signal,
        })

        if (!controller.signal.aborted) {
          setBusinesses(data.businesses || [])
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
                <BusinessCard business={business} />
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

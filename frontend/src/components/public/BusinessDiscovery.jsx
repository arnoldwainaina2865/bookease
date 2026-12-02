import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  Store,
  Map,
  Compass,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react'

import BusinessCard from './BusinessCard'
import { getPublicBusinesses } from '../../services/marketplaceService'

const categories = [
  { label: 'All businesses', value: '' },
  { label: 'Beauty', value: 'Beauty' },
  { label: 'Grooming', value: 'Grooming' },
  { label: 'Fitness', value: 'Fitness' },
  { label: 'Spa', value: 'Spa' },
]

function BusinessResults({ search, category, page, onPageChange }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getPublicBusinesses({
      search,
      category,
      page,
      perPage: 6,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult(data)
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            'Unable to load businesses.'
          )
        }
      })

    return () => controller.abort()
  }, [search, category, page, retry])

  if (error) {
    return (
      <div role="alert" className="rounded-card border border-border bg-surface p-6">
        <p className="text-sm text-danger-text">{error}</p>

        <button
          type="button"
          onClick={() => {
            setError('')
            setRetry((value) => value + 1)
          }}
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary"
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    )
  }

  if (!result) {
    return (
      <div
        role="status"
        aria-label="Loading businesses"
        className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
      >
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-card border border-border bg-surface"
          >
            <div className="h-48 animate-pulse bg-surface-muted motion-reduce:animate-none" />
            <div className="space-y-4 p-5">
              <div className="h-4 w-1/3 rounded bg-surface-muted" />
              <div className="h-6 w-3/4 rounded bg-surface-muted" />
              <div className="h-4 w-1/2 rounded bg-surface-muted" />
              <div className="h-11 rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  const businesses = result.businesses || []
  const pagination = result.pagination

  return (
    <>
      <p aria-live="polite" className="mb-4 text-sm text-muted">
        {pagination.total_businesses} {pagination.total_businesses === 1 ? 'business' : 'businesses'} found
      </p>

      {businesses.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-10 text-center">
          <Store size={32} className="mx-auto mb-4 text-muted" />

          <h3 className="font-semibold">
            No businesses found
          </h3>

          <p className="mt-2 text-sm text-muted">
            Try another search or select a different category.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {businesses.map((business) => (
            <BusinessCard
              key={business.id}
              business={business}
            />
          ))}
        </div>
      )}

      {pagination.total_pages > 1 && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={!pagination.has_previous}
            onClick={() => onPageChange(page - 1)}
            className="flex items-center gap-2 rounded-button border border-border bg-surface px-4 py-2.5 text-sm disabled:opacity-40"
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <p className="text-xs text-muted sm:text-sm">
            Page {page} of {pagination.total_pages}
          </p>

          <button
            type="button"
            disabled={!pagination.has_next}
            onClick={() => onPageChange(page + 1)}
            className="flex items-center gap-2 rounded-button border border-border bg-surface px-4 py-2.5 text-sm disabled:opacity-40"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  )
}

export default function BusinessDiscovery() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)

  function handleSearch(event) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setCategory('')
    setPage(1)
  }

  return (
    <section className="mb-10" id="discover-businesses">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">
            Discover businesses
          </h2>

          <p className="mt-1 text-sm text-muted">
            Find your next favourite place and explore its services.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/services"
            className="inline-flex items-center gap-2 rounded-button border border-border bg-surface px-3 py-2 text-sm font-medium transition hover:border-primary hover:text-primary"
          >
            <Compass size={16} aria-hidden="true" />
            All services
          </Link>

          <Link
            to="/services?view=map"
            className="inline-flex items-center gap-2 rounded-button border border-border bg-surface px-3 py-2 text-sm font-medium transition hover:border-primary hover:text-primary"
          >
            <Map size={16} aria-hidden="true" />
            Explore map
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleSearch}
        className="mb-4 flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"
          />

          <input
            type="search"
            aria-label="Search businesses"
            placeholder="Search businesses, services or locations"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="min-h-12 w-full rounded-input border border-border bg-surface py-3 pl-12 pr-4 text-sm"
          />
        </div>

        <button
          type="submit"
          className="rounded-button bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          Search
        </button>
      </form>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {categories.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={category === item.value}
            onClick={() => {
              setCategory(item.value)
              setPage(1)
            }}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
              category === item.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted hover:border-primary'
            }`}
          >
            {item.label}
          </button>
        ))}

        {(search || category) && (
          <button
            type="button"
            onClick={clearFilters}
            className="px-3 py-2 text-sm font-medium text-primary hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      <BusinessResults
        key={JSON.stringify([search, category, page])}
        search={search}
        category={category}
        page={page}
        onPageChange={setPage}
      />
    </section>
  )
}

import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search,
  MapPin,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Map as MapIcon,
  SearchX,
  RefreshCw,
} from 'lucide-react'

import DiscoveryLayout from '../../components/layout/DiscoveryLayout'
import ServiceCard from '../../components/public/ServiceCard'
import { getPublicServices } from '../../services/marketplaceService'

const MarketplaceMap = lazy(
  () => import('../../components/maps/MarketplaceMap')
)

function MarketplaceResults({ search, location, category, page, minPrice, maxPrice, sort }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [params, setParams] = useSearchParams()

  const view = params.get('view') === 'map' ? 'map' : 'list'

  function changeView(nextView) {
    const next = new URLSearchParams(params)

    if (nextView === 'map') {
      next.set('view', 'map')
    } else {
      next.delete('view')
    }

    setParams(next)
  }


  useEffect(() => {
    const controller = new AbortController()

    getPublicServices({
        minPrice,
        maxPrice,
        sort,
      search,
      location,
      category,
      page,
      perPage: 12,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setResult(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            'Unable to load services. Please try again.'
          )
        }
      })

    return () => controller.abort()
  }, [search, location, category, page, minPrice, maxPrice, sort, retry])

  function changePage(nextPage) {
    const next = new URLSearchParams(params)
    next.set('page', String(nextPage))
    setParams(next)
  }

  if (error) {
    return (
      <div role="alert" className="rounded-card border border-border bg-surface p-12 text-center">
        <p className="font-semibold text-danger-text">{error}</p>
        <button
          onClick={() => {
            setError('')
            setResult(null)
            setRetry((value) => value + 1)
          }}
          className="mx-auto mt-5 flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm text-primary-foreground"
        >
          <RefreshCw size={16} /> Try again
        </button>
      </div>
    )
  }

  if (!result) {
    return (
      <div role="status" aria-label="Loading services" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-80 rounded-[24px] border border-border bg-surface-muted motion-safe:animate-pulse"
          />
        ))}
      </div>
    )
  }

  const services = result.services || []
  const pagination = result.pagination

  return (
    <>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-bold">
            Available services
          </h2>
          <p role="status" className="mt-1 text-sm text-muted">
            {pagination.total_services} services found
          </p>
        </div>

        <div
          role="group"
          aria-label="Marketplace view"
          className="inline-flex shrink-0 rounded-xl border border-border bg-surface p-1"
        >
          {[
            { value: 'list', label: 'List', Icon: LayoutGrid },
            { value: 'map', label: 'Map', Icon: MapIcon },
          ].map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => changeView(value)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                view === value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted hover:bg-surface-muted'
              }`}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {services.length === 0 ? (
        <div className="rounded-[24px] border border-border bg-surface px-6 py-16 text-center">
          <SearchX size={42} className="mx-auto text-muted" />
          <h3 className="mt-5 text-xl font-bold">
            No services found
          </h3>
          <p className="mt-3 text-sm text-muted">
            Try adjusting your search, location, category or price range.
          </p>
          <Link
            to="/services"
            className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm text-primary-foreground"
          >
            Clear filters
          </Link>
        </div>
      ) : view === 'map' ? (
        <Suspense
          fallback={
            <div
              role="status"
              className="flex h-96 items-center justify-center rounded-card border border-border bg-surface-muted text-sm text-muted"
            >
              Loading marketplace map...
            </div>
          }
        >
          <MarketplaceMap services={services} />
        </Suspense>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      )}

      {(pagination.total_pages > 1 || page > 1) && (
        <nav aria-label="Results pagination" className="mt-10 flex items-center justify-center gap-5">
          <button
            disabled={!pagination.has_previous}
            onClick={() => changePage(page - 1)}
            className="rounded-xl border border-border p-3 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft size={20} />
          </button>

          <span className="text-sm text-muted">
            Page {page} of {pagination.total_pages || 1}
          </span>

          <button
            disabled={!pagination.has_next}
            onClick={() => changePage(page + 1)}
            className="rounded-xl border border-border p-3 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight size={20} />
          </button>
        </nav>
      )}
    </>
  )
}

function SearchForm({ search, location, category, minPrice, maxPrice, sort }) {
  const [params, setParams] = useSearchParams()

  function handleSearch(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next = new URLSearchParams()

    for (const name of ['search', 'location', 'category', 'min_price', 'max_price', 'sort']) {
      const value = String(data.get(name) || '').trim()
      if (value) next.set(name, value)
    }

    if (params.get('view') === 'map') {
      next.set('view', 'map')
    }

    setParams(next)
  }

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-4 py-3.5 text-sm text-foreground'

  return (
    <form
      onSubmit={handleSearch}
      className="mt-9 grid gap-4 rounded-[24px] border border-border bg-surface p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3 lg:items-end"
    >
      <label className="space-y-2">
        <span className="flex items-center gap-2 text-xs font-semibold">
          <Search size={15} /> Service or business
        </span>
        <input
          name="search"
          defaultValue={search}
          placeholder="e.g. Haircut"
          className={inputClass}
        />
      </label>

      <label className="space-y-2">
        <span className="flex items-center gap-2 text-xs font-semibold">
          <MapPin size={15} /> Location
        </span>
        <input
          name="location"
          defaultValue={location}
          placeholder="e.g. Westlands"
          className={inputClass}
        />
      </label>

      <label className="space-y-2">
        <span className="text-xs font-semibold">Category</span>
        <input
          name="category"
          defaultValue={category}
          placeholder="All categories"
          className={inputClass}
        />
      </label>


      <label className="space-y-2">
        <span className="text-xs font-semibold">
          Minimum price (KSh)
        </span>
        <input
          name="min_price"
          type="number"
          min="0"
          max="99999999.99"
          step="0.01"
          defaultValue={minPrice}
          placeholder="No minimum"
          className={inputClass}
        />
      </label>

      <label className="space-y-2">
        <span className="text-xs font-semibold">
          Maximum price (KSh)
        </span>
        <input
          name="max_price"
          type="number"
          min="0"
          max="99999999.99"
          step="0.01"
          defaultValue={maxPrice}
          placeholder="No maximum"
          className={inputClass}
        />
      </label>

      <label className="space-y-2">
        <span className="text-xs font-semibold">Sort by</span>
        <select
          name="sort"
          defaultValue={sort}
          className={inputClass}
        >
          <option value="newest">Newest services</option>
          <option value="price_asc">Lowest price</option>
          <option value="price_desc">Highest price</option>
          <option value="name">Service name (A–Z)</option>
        </select>
      </label>

      <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 lg:col-span-3">
        <Link
          to="/services"
          className="text-sm font-medium text-muted hover:text-primary"
        >
          Clear filters
        </Link>

      <button
        type="submit"
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
      >
        <Search size={18} />
        Find services
      </button>
      </div>
    </form>
  )
}

export default function Marketplace() {
  const [params] = useSearchParams()

  const search = params.get('search') || ''
  const location = params.get('location') || ''
  const category = params.get('category') || ''
  const minPrice = params.get('min_price') || ''
  const maxPrice = params.get('max_price') || ''
  const sort = params.get('sort') || 'newest'

  const requestedPage = Number(params.get('page') || 1)
  const page = Number.isSafeInteger(requestedPage)
    ? Math.max(1, requestedPage)
    : 1

  const activeFilters = [
    search && `Search: ${search}`,
    location && `Location: ${location}`,
    category && `Category: ${category}`,
    minPrice && `From KSh ${minPrice}`,
    maxPrice && `Up to KSh ${maxPrice}`,
    sort !== 'newest' && ({
      price_asc: 'Lowest price first',
      price_desc: 'Highest price first',
      name: 'Service name A–Z',
    }[sort]),
  ].filter(Boolean)

  const filterKey = JSON.stringify([search, location, category, minPrice, maxPrice, sort])

  return (
    <DiscoveryLayout>
      <section className="border-b border-border bg-surface-muted">
        <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-primary">
            <ArrowLeft size={16} /> Back to home
          </Link>

          <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-primary">
            The BookEase marketplace
          </p>

          <h1 className="mt-4 max-w-3xl font-heading text-4xl font-extrabold tracking-tight sm:text-6xl">
            Discover your next experience.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-7 text-muted">
            Explore local businesses and find services that fit
            your lifestyle, schedule and budget.
          </p>

          <SearchForm
            key={filterKey}
            search={search}
            location={location}
            category={category}
            minPrice={minPrice}
            maxPrice={maxPrice}
            sort={sort}
          />
        </div>
      </section>

      <section className="mx-auto min-h-[50vh] max-w-7xl px-5 py-14 lg:px-8">
        {activeFilters.length > 0 && (
          <div className="mb-7 flex flex-wrap items-center gap-2">
            <span className="mr-2 text-xs font-semibold text-muted">
              Active filters
            </span>

            {activeFilters.map((filter) => (
              <span
                key={filter}
                className="rounded-full border border-border bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary"
              >
                {filter}
              </span>
            ))}

            <Link
              to="/services"
              className="ml-2 text-xs font-semibold text-primary underline"
            >
              Clear all
            </Link>
          </div>
        )}

        <MarketplaceResults
          key={`${filterKey}:${page}`}
          search={search}
          location={location}
          category={category}
          minPrice={minPrice}
          maxPrice={maxPrice}
          sort={sort}
          page={page}
        />
      </section>
    </DiscoveryLayout>
  )
}

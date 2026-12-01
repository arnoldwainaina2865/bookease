import { useEffect, useRef, useState } from 'react'
import { Search, MapPin, LoaderCircle, X } from 'lucide-react'

import {
  searchLocations,
  isGeocodingConfigured,
} from '../../services/geocodingService'

export default function LocationSearch({
  onSelect,
  disabled = false,
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)

  const requestRef = useRef(null)

  useEffect(() => {
    return () => requestRef.current?.abort()
  }, [])

  const clearResults = () => {
    requestRef.current?.abort()
    requestRef.current = null

    setResults([])
    setError('')
    setLoading(false)
    setSearched(false)
  }

  const handleSearch = async (event) => {
    event.preventDefault()

    if (disabled || loading) return

    clearResults()

    const controller = new AbortController()
    requestRef.current = controller

    setLoading(true)

    try {
      const locations = await searchLocations(
        query,
        controller.signal
      )

      if (controller.signal.aborted) return

      setResults(locations)
      setSearched(true)
    } catch (err) {
      if (controller.signal.aborted) return

      setError(
        err.message || 'Unable to search for locations.'
      )
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }

  const selectResult = (result) => {
    onSelect({
      latitude: Number(result.latitude.toFixed(6)),
      longitude: Number(result.longitude.toFixed(6)),
      label: result.label,
    })

    setQuery(result.label)
    clearResults()
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleSearch}>
        <label
          htmlFor="business-location-search"
          className="mb-2 block text-sm font-medium"
        >
          Find your business location
        </label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <input
              id="business-location-search"
              type="search"
              value={query}
              disabled={disabled || !isGeocodingConfigured}
              maxLength={200}
              autoComplete="off"
              placeholder="Search building, street or landmark"
              onChange={(event) => {
                setQuery(event.target.value)
                clearResults()
              }}
              className="w-full rounded-input border border-border bg-background py-3 pl-10 pr-4 text-sm text-foreground"
            />
          </div>

          <button
            type="submit"
            disabled={
              disabled ||
              loading ||
              query.trim().length < 3 ||
              !isGeocodingConfigured
            }
            className="inline-flex items-center justify-center gap-2 rounded-button bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Search size={17} />
            )}

            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>

      {!isGeocodingConfigured && (
        <p className="text-xs text-muted">
          Address search is unavailable. You can still
          select a location directly on the map.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-button bg-danger-soft p-3 text-sm text-danger-text"
        >
          {error}
        </p>
      )}

      {searched && results.length === 0 && (
        <p role="status" className="text-sm text-muted">
          No matching locations found. Try a nearby
          building, street or landmark.
        </p>
      )}

      {results.length > 0 && (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p role="status" className="text-xs font-medium text-muted">
              {results.length} matching locations
            </p>

            <button
              type="button"
              onClick={clearResults}
              aria-label="Dismiss search results"
              className="rounded-button p-1 text-muted hover:bg-surface-muted"
            >
              <X size={16} />
            </button>
          </div>

          <ul className="divide-y divide-border">
            {results.map((result) => (
              <li key={result.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => selectResult(result)}
                  className="flex w-full items-start gap-3 px-4 py-4 text-left transition hover:bg-surface-muted disabled:opacity-50"
                >
                  <MapPin
                    size={18}
                    className="mt-0.5 shrink-0 text-primary"
                  />

                  <span className="text-sm leading-relaxed">
                    {result.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-muted">
        Address search powered by{' '}
        <a
          href="https://www.geoapify.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          Geoapify
        </a>
        {' · '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          OpenStreetMap contributors
        </a>
      </p>
    </div>
  )
}

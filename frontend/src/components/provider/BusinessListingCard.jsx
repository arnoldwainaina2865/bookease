import BusinessImage from '../public/BusinessImage'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Store,
  Globe,
  MapPin,
  ExternalLink,
  Copy,
  Share2,
  CheckCircle2,
  RefreshCw,
  Settings2,
} from 'lucide-react'

import { getBusinessLocation } from '../../services/locationService'
import { hasCoordinates } from '../maps/mapUtils'

export default function BusinessListingCard() {
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getBusinessLocation(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return

        setProvider(data)
        setError('')
      })
      .catch((err) => {
        if (controller.signal.aborted) return

        setError(
          err.response?.data?.message ||
          'Unable to retrieve your business listing.'
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshKey])

  useEffect(() => {
    const refresh = () => {
      setRefreshKey((value) => value + 1)
    }

    window.addEventListener('bookease:location-updated', refresh)
    window.addEventListener('bookease:branding-updated', refresh)

    return () => {
      window.removeEventListener('bookease:branding-updated', refresh)
      window.removeEventListener(
        'bookease:location-updated',
        refresh
      )
    }
  }, [])

  const profilePath = provider?.id
    ? `/businesses/${provider.id}`
    : ''

  const profileUrl = profilePath
    ? new URL(profilePath, window.location.origin).href
    : ''

  const mapped = hasCoordinates(provider)

  const copyLink = async () => {
    setFeedback('')

    try {
      await navigator.clipboard.writeText(profileUrl)
      setFeedback('Business profile link copied.')
    } catch {
      setFeedback(
        'Unable to copy automatically. Select and copy the link manually.'
      )
    }
  }

  const shareProfile = async () => {
    setFeedback('')

    if (!navigator.share) {
      await copyLink()
      return
    }

    try {
      await navigator.share({
        title: provider.business_name,
        text: `Discover ${provider.business_name} on BookEase.`,
        url: profileUrl,
      })
    } catch (err) {
      if (err.name !== 'AbortError') {
        await copyLink()
      }
    }
  }

  const refreshListing = () => {
    setLoading(true)
    setError('')
    setRefreshKey((value) => value + 1)
  }

  const secondaryButton =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted'

  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
      <div className="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Store size={24} />
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold">
              Your business on BookEase
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-muted">
              Manage how customers discover your business.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshListing}
          disabled={loading}
          aria-label="Refresh business listing"
          className="rounded-button border border-border p-2.5 text-muted hover:bg-surface-muted"
        >
          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />
        </button>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {loading ? (
          <p role="status" className="text-sm text-muted">
            Loading your business listing...
          </p>
        ) : error || !provider?.id ? (
          <div role="alert" className="space-y-3">
            <p className="text-sm text-danger-text">
              {error || 'Business profile unavailable.'}
            </p>

            <button
              type="button"
              onClick={refreshListing}
              className={secondaryButton}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {provider.cover_url && (
              <BusinessImage
                provider={provider}
                kind="cover"
                privateImage
                className="h-48 w-full rounded-card"
              />
            )}

            <div className="flex items-center gap-4">
              <BusinessImage
                provider={provider}
                privateImage
                className="h-16 w-16 shrink-0 rounded-xl border border-border"
              />

              <div className="min-w-0">
              <h3 className="text-xl font-bold">
                {provider.business_name}
              </h3>

              <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                <MapPin size={16} />
                {provider.location}
              </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-card border border-border bg-surface-muted p-4">
                <p className="text-xs text-muted">
                  Business visibility
                </p>

                <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                  <Globe size={17} className="text-primary" />

                  {provider.is_available
                    ? 'Public listing'
                    : 'Currently unavailable'}
                </p>
              </div>

              <div className="rounded-card border border-border bg-surface-muted p-4">
                <p className="text-xs text-muted">
                  Map location
                </p>

                <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                  <MapPin size={17} className="text-primary" />

                  {mapped ? 'Location saved' : 'Not published'}
                </p>
              </div>
            </div>

            {!mapped && (
              <p className="rounded-button bg-primary-soft p-3 text-sm text-primary">
                Publish your exact business location so customers
                can find you on the map and get directions.
              </p>
            )}

            {provider.is_available && (
              <>
                <div>
                  <label className="mb-2 block text-xs font-medium text-muted">
                    Your public business link
                  </label>

                  <div className="flex gap-2">
                    <input
                      aria-label="Public business link"
                      readOnly
                      value={profileUrl}
                      onFocus={(event) => event.target.select()}
                      className="min-w-0 flex-1 rounded-input border border-border bg-background px-3 py-3 text-sm"
                    />

                    <button
                      type="button"
                      onClick={copyLink}
                      aria-label="Copy business link"
                      className={secondaryButton}
                    >
                      <Copy size={17} />
                    </button>
                  </div>
                </div>

                <Link
                  to={profilePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-button bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
                >
                  View public business profile
                  <ExternalLink size={17} />
                </Link>
              </>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {provider.is_available && (
                <button
                  type="button"
                  onClick={shareProfile}
                  className={secondaryButton}
                >
                  <Share2 size={17} />
                  Share profile
                </button>
              )}

              <Link
                to="/provider/settings#business-location"
                className={secondaryButton}
              >
                <MapPin size={17} />
                Edit location
              </Link>

              <Link
                to="/provider/settings#business-branding"
                className={secondaryButton}
              >
                Edit branding
              </Link>

              <Link
                to="/provider/services"
                className={secondaryButton}
              >
                <Settings2 size={17} />
                Manage services
              </Link>
            </div>

            {feedback && (
              <p
                role="status"
                className="flex items-center gap-2 text-sm text-primary"
              >
                <CheckCircle2 size={17} />
                {feedback}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

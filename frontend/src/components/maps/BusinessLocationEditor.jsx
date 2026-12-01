import { useEffect, useRef, useState } from 'react'
import { MapPin, Save, Trash2, RefreshCw, LocateFixed, Crosshair } from 'lucide-react'

import ConfirmDialog from '../ui/ConfirmDialog'
import { useConfirm } from '../../hooks/useConfirm'

import {
  reverseGeocode,
  isGeocodingConfigured,
} from '../../services/geocodingService'

import BusinessMap from './BusinessMap'
import LocationSearch from './LocationSearch'
import { hasCoordinates } from './mapUtils'

import {
  getBusinessLocation,
  updateBusinessLocation,
} from '../../services/locationService'

export default function BusinessLocationEditor() {
  const { confirm, dialogProps } = useConfirm()
  const [provider, setProvider] = useState(null)
  const [address, setAddress] = useState('')
  const [detectingAddress, setDetectingAddress] = useState(false)
  const [addressNotice, setAddressNotice] = useState('')
  const addressRequest = useRef(null)

  useEffect(() => {
    return () => addressRequest.current?.abort()
  }, [])
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [locating, setLocating] = useState(false)
  const [accuracy, setAccuracy] = useState(null)
  const [recenterKey, setRecenterKey] = useState(0)


  useEffect(() => {
    const controller = new AbortController()

    getBusinessLocation(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return

        setProvider(data)
        setAddress(data.location || '')
        setLatitude(String(data.latitude ?? ''))
        setLongitude(String(data.longitude ?? ''))
      })
      .catch((err) => {
        if (controller.signal.aborted) return

        setError(
          err.response?.data?.message ||
          'Unable to load your business location.'
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshKey])

  const selectedLocation =
    latitude.trim() !== '' && longitude.trim() !== ''
      ? {
          latitude: Number(latitude),
          longitude: Number(longitude),
        }
      : null

  const validLocation = hasCoordinates(selectedLocation)

  const cancelAddressDetection = () => {
    addressRequest.current?.abort()
    addressRequest.current = null
    setDetectingAddress(false)
  }

  const detectAddress = async (location) => {
    cancelAddressDetection()
    setAddressNotice('')

    if (!isGeocodingConfigured) {
      setAddressNotice('Enter your business address manually.')
      return
    }

    const controller = new AbortController()
    addressRequest.current = controller
    setDetectingAddress(true)

    try {
      const detected = await reverseGeocode(
        location.latitude,
        location.longitude,
        controller.signal
      )

      if (controller.signal.aborted) return

      setAddress(detected)
      setAddressNotice(
        'Address detected. Review it before saving.'
      )
    } catch (err) {
      if (controller.signal.aborted) return

      setAddressNotice(
        err.message || 'Please enter your address manually.'
      )
    } finally {
      if (!controller.signal.aborted) {
        setDetectingAddress(false)
      }
    }
  }

  const selectLocation = (location) => {
    if (saving) return
    setAccuracy(null)

    setLatitude(String(location.latitude))
    setLongitude(String(location.longitude))
    setError('')
    setSuccess('')

    cancelAddressDetection()

    if (location.label) {
      setAddress(location.label)
      setAddressNotice(
        'Address selected. Review it before saving.'
      )
    } else {
      setAddress('')
      detectAddress(location)
    }
  }

  const locateBusiness = () => {
    setError('')
    setSuccess('')
    setAccuracy(null)

    if (!navigator.geolocation) {
      setError('Location services are unavailable in this browser.')
      return
    }

    setLocating(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        selectLocation({
          latitude: Number(
            position.coords.latitude.toFixed(6)
          ),
          longitude: Number(
            position.coords.longitude.toFixed(6)
          ),
        })

        setAccuracy(Math.round(position.coords.accuracy))
        setRecenterKey((value) => value + 1)
        setLocating(false)
      },
      (err) => {
        const messages = {
          1: 'Location permission was denied.',
          2: 'Your current location could not be determined.',
          3: 'Location request timed out. Please try again.',
        }

        setError(
          messages[err.code] ||
          'Unable to retrieve your current location.'
        )

        setLocating(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    )
  }

  const saveLocation = async (remove = false) => {
    setError('')
    setSuccess('')

    if (!remove && !validLocation) {
      setError('Please select a valid business location.')
      return
    }

    if (!remove && (!address.trim() || address.trim().length > 255)) {
      setError('Enter a business address of 1–255 characters.')
      return
    }

    if (detectingAddress) return

    setSaving(true)

    try {
      const updated = await updateBusinessLocation(
        remove
          ? null
          : {
              ...selectedLocation,
              address: address.trim(),
            }
      )

      setProvider(updated)
      setAddress(updated.location || '')
      setAddressNotice('')
      setLatitude(String(updated.latitude ?? ''))
      setLongitude(String(updated.longitude ?? ''))

      setSuccess(
        remove
          ? 'Your public map location has been removed.'
          : 'Your business address and map location have been saved.'
      )
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to save your business location.'
      )
    } finally {
      setSaving(false)
    }
  }

  const removeLocation = async () => {
    const approved = await confirm({
      title: 'Remove business location?',
      message:
        'Customers will no longer see your business pin or access coordinate-based directions. Your registered address and services will remain available.',
      confirmLabel: 'Remove location',
      destructive: true,
    })

    if (approved) {
      await saveLocation(true)
    }
  }

  const inputClass =
    'w-full rounded-input border border-border bg-background px-4 py-3 text-sm text-foreground'

  return (
    <section className="max-w-5xl rounded-card border border-border bg-surface">
      <header className="border-b border-border p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-button bg-primary-soft text-primary">
            <MapPin size={22} />
          </div>

          <div>
            <h2 className="text-lg font-semibold">
              Business location
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-muted">
              Help customers find your business on the map.
            </p>
          </div>
        </div>
      </header>

      <div className="space-y-5 p-6">
        {loading ? (
          <p className="text-sm text-muted">
            Loading business location...
          </p>
        ) : !provider ? (
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              setError('')
              setRefreshKey((value) => value + 1)
            }}
            className="rounded-button border border-border px-4 py-2 text-sm"
          >
            Try again
          </button>
        ) : (
          <>
            <div className="rounded-card bg-surface-muted p-4">
              <p className="text-xs text-muted">
                Registered business address
              </p>

              <p className="mt-1 text-sm font-semibold">
                {provider.location}
              </p>
            </div>

            <p className="text-sm leading-relaxed text-muted">
              Click the map to place a marker, then drag it
              to your exact business location. You can also
              enter coordinates manually.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={locateBusiness}
                disabled={locating || saving}
                className="inline-flex items-center gap-2 rounded-button border border-border bg-surface px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:opacity-50"
              >
                {locating ? (
                  <RefreshCw size={17} className="animate-spin" />
                ) : (
                  <LocateFixed size={17} />
                )}

                {locating ? 'Finding location...' : 'Use my location'}
              </button>

              <button
                type="button"
                disabled={!validLocation || saving || locating}
                onClick={() => setRecenterKey((value) => value + 1)}
                className="inline-flex items-center gap-2 rounded-button border border-border bg-surface px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:opacity-50"
              >
                <Crosshair size={17} />
                Center on pin
              </button>
            </div>

            {accuracy !== null && (
              <div
                role="status"
                className="rounded-button bg-primary-soft p-3 text-sm text-primary"
              >
                Estimated location accuracy: ±{accuracy} metres.
                Verify and adjust the pin before saving.
              </div>
            )}

            <LocationSearch
              disabled={saving || locating}
              onSelect={selectLocation}
            />

            <BusinessMap
              editable
              recenterKey={recenterKey}
              selectedLocation={selectedLocation}
              onSelect={locating || saving ? undefined : selectLocation}
              height="380px"
            />

            <div className="space-y-3">
              <label
                htmlFor="public-business-address"
                className="block text-sm font-semibold"
              >
                Public business address
              </label>

              <input
                id="public-business-address"
                type="text"
                value={address}
                maxLength={255}
                disabled={saving || locating}
                placeholder="Building, street, town or county"
                onChange={(event) => {
                  cancelAddressDetection()
                  setAddress(event.target.value)
                  setAddressNotice('')
                  setSuccess('')
                  setError('')
                }}
                className={inputClass}
              />

              <p className="text-xs leading-relaxed text-muted">
                This address will appear on your business profile,
                marketplace listings and customer appointments.
                Include your building or shop number where applicable.
              </p>

              <button
                type="button"
                disabled={
                  !validLocation ||
                  saving ||
                  locating ||
                  detectingAddress ||
                  !isGeocodingConfigured
                }
                onClick={() => detectAddress(selectedLocation)}
                className="inline-flex items-center gap-2 rounded-button border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface-muted disabled:opacity-50"
              >
                <MapPin size={16} />
                {detectingAddress
                  ? 'Detecting address...'
                  : 'Detect address from pin'}
              </button>

              {addressNotice && (
                <p role="status" className="text-xs text-muted">
                  {addressNotice}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium">
                  Latitude
                </span>

                <input
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  value={latitude}
                  disabled={saving || locating}
                  onChange={(event) => {
                    cancelAddressDetection()
                    setAddress('')
                    setAddressNotice(
                      'Detect or enter the address for the new coordinates.'
                    )
                    setLatitude(event.target.value)
                    setSuccess('')
                    setError('')
                  }}
                  placeholder="-1.000000"
                  className={inputClass}
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium">
                  Longitude
                </span>

                <input
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  value={longitude}
                  disabled={saving || locating}
                  onChange={(event) => {
                    cancelAddressDetection()
                    setAddress('')
                    setAddressNotice(
                      'Detect or enter the address for the new coordinates.'
                    )
                    setLongitude(event.target.value)
                    setSuccess('')
                    setError('')
                  }}
                  placeholder="36.000000"
                  className={inputClass}
                />
              </label>
            </div>

            <div className="rounded-card border border-border bg-surface-muted p-4 text-xs leading-relaxed text-muted">
              Your saved coordinates will be publicly visible
              to customers. Only select a location that you
              are comfortable sharing as your business address.
            </div>
          </>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-button bg-danger-soft p-4 text-sm text-danger-text"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="rounded-button bg-primary-soft p-4 text-sm text-primary"
          >
            {success}
          </p>
        )}
      </div>

      {provider && (
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border p-6">
          <button
            type="button"
            disabled={
              saving || locating || detectingAddress ||
              !hasCoordinates(provider)
            }
            onClick={removeLocation}
            className="flex items-center gap-2 rounded-button border border-border px-4 py-2.5 text-sm text-danger disabled:opacity-40"
          >
            <Trash2 size={16} />
            Remove location
          </button>

          <button
            type="button"
            disabled={
              saving ||
              locating ||
              detectingAddress ||
              !validLocation ||
              !address.trim() ||
              address.trim().length > 255
            }
            onClick={() => saveLocation()}
            className="flex items-center gap-2 rounded-button bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {saving
              ? <RefreshCw size={16} className="animate-spin" />
              : <Save size={16} />}

            {saving ? 'Saving...' : 'Save address and map location'}
          </button>
        </footer>
      )}
      <ConfirmDialog {...dialogProps} />
    </section>
  )
}

import { useEffect, useRef, useState } from 'react'

import {
  ImagePlus,
  Upload,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Globe,
} from 'lucide-react'

import BusinessImage from '../public/BusinessImage'

import {
  getBrandingProfile,
  uploadBusinessImage,
  removeBusinessImage,
} from '../../services/brandingService'

const imageTypes = {
  logo: {
    label: 'Business logo',
    limit: 5,
    dimensions: '512 × 512 pixels',
  },
  cover: {
    label: 'Cover photograph',
    limit: 10,
    dimensions: '1600 × 900 pixels',
  },
}

const allowedFormats = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

const buttonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50'

export default function BusinessBrandingEditor() {
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [removeKind, setRemoveKind] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const logoInput = useRef(null)
  const coverInput = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    getBrandingProfile(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return

        setProvider(data)
        setError('')
      })
      .catch((err) => {
        if (controller.signal.aborted) return

        setError(
          err.response?.data?.message ||
          'Unable to load business branding.'
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshKey])

  function notifyUpdate(data) {
    setProvider(data)

    window.dispatchEvent(
      new Event('bookease:branding-updated')
    )
  }

  async function handleUpload(kind, event) {
    const file = event.target.files?.[0]

    event.target.value = ''

    if (!file || busy) return

    setError('')
    setSuccess('')
    setRemoveKind(null)

    if (!allowedFormats.includes(file.type)) {
      setError('Please select a JPEG, PNG or WebP image.')
      return
    }

    const limit = imageTypes[kind].limit

    if (file.size > limit * 1024 * 1024) {
      setError(`The image must not exceed ${limit} MB.`)
      return
    }

    setBusy(kind)

    try {
      const data = await uploadBusinessImage(kind, file)

      notifyUpdate(data)

      setSuccess(
        `${imageTypes[kind].label} updated successfully.`
      )
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to upload your image. Please try again.'
      )
    } finally {
      setBusy('')
    }
  }

  async function handleRemove() {
    const kind = removeKind

    if (!kind || busy) return

    setBusy(kind)
    setError('')
    setSuccess('')

    try {
      const data = await removeBusinessImage(kind)

      notifyUpdate(data)

      setSuccess(
        `${imageTypes[kind].label} removed successfully.`
      )

      setRemoveKind(null)
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to remove your image.'
      )
    } finally {
      setBusy('')
    }
  }

  function renderControls(kind) {
    const inputRef = kind === 'logo'
      ? logoInput
      : coverInput

    const hasImage = Boolean(provider?.[`${kind}_url`])

    return (
      <div className="flex flex-wrap gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          disabled={Boolean(busy)}
          onChange={(event) => handleUpload(kind, event)}
        />

        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => inputRef.current?.click()}
          className={buttonClass}
        >
          {busy === kind ? (
            <RefreshCw size={17} className="animate-spin" />
          ) : (
            <Upload size={17} />
          )}

          {busy === kind
            ? 'Processing...'
            : hasImage
              ? `Replace ${kind}`
              : `Upload ${kind}`}
        </button>

        {hasImage && (
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => setRemoveKind(kind)}
            className={`${buttonClass} text-danger-text`}
          >
            <Trash2 size={17} />
            Remove {kind}
          </button>
        )}
      </div>
    )
  }

  return (
    <section
      id="business-branding"
      className="scroll-mt-24 overflow-hidden rounded-card border border-border bg-surface shadow-sm"
    >
      <div className="flex items-start gap-4 border-b border-border p-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <ImagePlus size={24} />
        </div>

        <div>
          <h2 className="font-heading text-lg font-bold">
            Business branding
          </h2>

          <p className="mt-1 text-sm text-muted">
            Personalise how customers discover your business.
          </p>
        </div>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {loading ? (
          <p role="status" className="text-sm text-muted">
            Loading business branding...
          </p>
        ) : !provider ? (
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              setLoading(true)
              setRefreshKey((value) => value + 1)
            }}
          >
            Try again
          </button>
        ) : (
          <>
            <div className="space-y-3">
              <h3 className="font-semibold">
                Cover photograph
              </h3>

              <p className="text-xs text-muted">
                Recommended 1600 × 900 pixels.
                JPEG, PNG or WebP. Maximum 10 MB.
              </p>

              <BusinessImage
                provider={provider}
                kind="cover"
                privateImage
                className="aspect-video w-full rounded-card border border-border"
              />

              {renderControls('cover')}
            </div>

            <div className="border-t border-border pt-6">
              <h3 className="font-semibold">
                Business logo
              </h3>

              <div className="mt-4 flex flex-wrap items-center gap-5">
                <BusinessImage
                  provider={provider}
                  privateImage
                  className="h-24 w-24 shrink-0 rounded-2xl border border-border bg-surface-muted"
                />

                <div className="min-w-0 flex-1 space-y-3">
                  <p className="font-semibold">
                    {provider.business_name}
                  </p>

                  <p className="text-xs text-muted">
                    Recommended 512 × 512 pixels.
                    JPEG, PNG or WebP. Maximum 5 MB.
                  </p>

                  {renderControls('logo')}
                </div>
              </div>
            </div>

            {removeKind && (
              <div
                role="group"
                aria-label="Confirm image removal"
                className="space-y-3 rounded-card border border-border bg-surface-muted p-4"
              >
                <p className="font-semibold">
                  Remove {imageTypes[removeKind].label.toLowerCase()}?
                </p>

                <p className="text-sm text-muted">
                  This photograph will no longer appear on your
                  business listing. You can upload another image
                  at any time.
                </p>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => setRemoveKind(null)}
                    className={buttonClass}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={handleRemove}
                    className={`${buttonClass} text-danger-text`}
                  >
                    {busy ? 'Removing...' : 'Confirm removal'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3 rounded-card bg-surface-muted p-4 text-sm text-muted">
              <Globe size={19} className="shrink-0 text-primary" />

              <p>
                Your images appear on your public business profile
                and marketplace listings when your business is
                available. Only upload photographs you have
                permission to publish.
              </p>
            </div>
          </>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-button bg-danger-soft p-4 text-sm text-danger-text"
          >
            <AlertCircle size={18} className="shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-button bg-primary-soft p-4 text-sm text-primary"
          >
            <CheckCircle2 size={18} className="shrink-0" />
            {success}
          </div>
        )}
      </div>
    </section>
  )
}

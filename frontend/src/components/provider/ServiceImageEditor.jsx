
import { useRef, useState } from 'react'
import {
  Upload,
  Trash2,
  LoaderCircle,
} from 'lucide-react'

import ServiceImage from '../public/ServiceImage'

import {
  uploadServiceImage,
  removeServiceImage,
} from '../../services/serviceImageService'

const MAX_SIZE = 5 * 1024 * 1024

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

export default function ServiceImageEditor({
  service,
  disabled = false,
  onUpdated,
  onBusyChange,
}) {
  const inputRef = useRef(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmRemoval, setConfirmRemoval] = useState(false)

  const locked = busy || disabled

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file || locked) return

    setError('')
    setMessage('')
    setConfirmRemoval(false)

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Choose a JPEG, PNG or WebP photograph.')
      return
    }

    if (file.size > MAX_SIZE) {
      setError('The photograph must not exceed 5 MB.')
      return
    }

    setBusy(true)
    onBusyChange?.(true)

    try {
      const updated = await uploadServiceImage(
        service.id,
        file
      )

      onUpdated(updated)
      setMessage('Photograph saved successfully.')
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to upload the photograph.'
      )
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const handleRemove = async () => {
    if (locked) return

    setError('')
    setMessage('')
    setBusy(true)
    onBusyChange?.(true)

    try {
      const updated = await removeServiceImage(
        service.id
      )

      onUpdated(updated)
      setConfirmRemoval(false)
      setMessage('Photograph removed successfully.')
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to remove the photograph.'
      )
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface-muted p-3 sm:p-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          Service photograph
        </h3>

        <p className="mt-1 text-xs text-muted">
          Help customers see what your service offers.
        </p>
      </div>

      <div className="overflow-hidden rounded-card border border-border">
        <ServiceImage
          service={service}
          privateImage
          eager
          className="aspect-[16/9] w-full"
        />
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleUpload}
        disabled={locked}
        className="hidden"
        aria-label="Choose service photograph"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={locked}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-button bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <Upload size={16} />
          )}

          {busy
            ? 'Processing...'
            : service.image_url
              ? 'Replace photograph'
              : 'Upload photograph'}
        </button>

        {service.image_url && (
          <button
            type="button"
            disabled={locked}
            onClick={() => setConfirmRemoval(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-button border border-danger/30 px-3 py-2 text-xs font-medium text-danger-text hover:bg-danger-soft disabled:opacity-50"
          >
            <Trash2 size={15} />
            Remove
          </button>
        )}
      </div>

      {confirmRemoval && (
        <div className="space-y-3 rounded-button border border-danger/30 bg-danger-soft p-3">
          <p className="text-xs text-danger-text">
            Remove this photograph from the service?
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={locked}
              onClick={handleRemove}
              className="rounded-button border border-danger/30 px-3 py-2 text-xs font-semibold text-danger-text disabled:opacity-50"
            >
              Confirm removal
            </button>

            <button
              type="button"
              disabled={locked}
              onClick={() => setConfirmRemoval(false)}
              className="rounded-button bg-surface px-3 py-2 text-xs font-medium text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-xs text-primary">
          {message}
        </p>
      )}

      <p className="text-xs leading-relaxed text-muted">
        JPEG, PNG or WebP. Maximum 5 MB.
        Recommended aspect ratio: 4:3.
        Photograph changes are saved immediately.
      </p>
    </section>
  )
}

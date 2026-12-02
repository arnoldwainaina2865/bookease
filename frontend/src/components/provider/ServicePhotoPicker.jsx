
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Upload, Trash2 } from 'lucide-react'

const MAX_SIZE = 5 * 1024 * 1024

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

function PhotoPreview({ file }) {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    const reader = new FileReader()

    reader.onload = () => setPreview(reader.result)
    reader.readAsDataURL(file)

    return () => {
      reader.onload = null

      if (reader.readyState === FileReader.LOADING) {
        reader.abort()
      }
    }
  }, [file])

  if (!preview) return null

  return (
    <img
      src={preview}
      alt="Selected service photograph"
      className="aspect-video w-full rounded-button object-cover"
    />
  )
}

export default function ServicePhotoPicker({
  file,
  onChange,
  disabled = false,
}) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')

  const handleSelection = (event) => {
    const selected = event.target.files?.[0]
    event.target.value = ''

    if (!selected) return

    setError('')

    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError('Choose a JPEG, PNG or WebP image.')
      return
    }

    if (selected.size > MAX_SIZE) {
      setError('The photograph must not exceed 5 MB.')
      return
    }

    onChange(selected)
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">
          Service photograph
        </h3>

        <span className="text-xs text-muted">
          Optional
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleSelection}
        disabled={disabled}
        className="hidden"
        aria-label="Choose service photograph"
      />

      {file ? (
        <div className="space-y-3 rounded-card border border-border p-3">
          <PhotoPreview
            key={`${file.name}:${file.lastModified}:${file.size}`}
            file={file}
          />

          <p className="truncate text-xs text-muted">
            {file.name}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-button border border-border px-3 py-2 text-xs font-medium hover:bg-surface-muted disabled:opacity-50"
            >
              <Upload size={15} />
              Replace
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onChange(null)
                setError('')
              }}
              className="inline-flex items-center gap-2 rounded-button px-3 py-2 text-xs font-medium text-danger-text hover:bg-danger-soft disabled:opacity-50"
            >
              <Trash2 size={15} />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed border-primary/40 bg-primary-soft/40 px-4 py-6 text-center transition hover:bg-primary-soft disabled:opacity-50"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ImagePlus size={23} strokeWidth={1.6} />
          </span>

          <span className="text-sm font-medium text-primary">
            Upload a service photograph
          </span>

          <span className="text-xs text-muted">
            JPEG, PNG or WebP · Maximum 5 MB
          </span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}

      <p className="text-xs text-muted">
        Recommended aspect ratio: 4:3.
        Your photograph will appear on your service card.
      </p>
    </section>
  )
}

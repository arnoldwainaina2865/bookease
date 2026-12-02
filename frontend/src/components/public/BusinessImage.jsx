import { useEffect, useState } from 'react'
import { Store, Image as ImageIcon } from 'lucide-react'

import {
  resolveBrandingUrl,
  getPrivateBrandingImage,
} from '../../services/brandingService'

function ImageContent({
  path,
  privateImage,
  kind,
  alt,
  className,
  eager,
}) {
  const [preview, setPreview] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!privateImage || !path) return

    const controller = new AbortController()
    let objectUrl = null

    getPrivateBrandingImage(path, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted || !blob) return

        objectUrl = URL.createObjectURL(blob)
        setPreview(objectUrl)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailed(true)
        }
      })

    return () => {
      controller.abort()

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [path, privateImage])

  const source = privateImage
    ? preview
    : resolveBrandingUrl(path)

  if (!source || failed) {
    const Placeholder = kind === 'cover' ? ImageIcon : Store

    return (
      <div
        className={`flex items-center justify-center bg-primary-soft text-primary ${className}`}
        aria-hidden="true"
      >
        <Placeholder
          size={kind === 'cover' ? 38 : 25}
          strokeWidth={1.5}
        />
      </div>
    )
  }

  return (
    <img
      src={source}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={`${kind === 'logo' ? 'object-contain' : 'object-cover'} ${className}`}
    />
  )
}

export default function BusinessImage({
  provider,
  kind = 'logo',
  privateImage = false,
  className = '',
  eager = false,
}) {
  const path = provider?.[`${kind}_url`] || null

  return (
    <ImageContent
      key={`${privateImage}:${path}`}
      path={path}
      privateImage={privateImage}
      kind={kind}
      alt={`${provider?.business_name || 'Business'} ${kind}`}
      className={className}
      eager={eager}
    />
  )
}

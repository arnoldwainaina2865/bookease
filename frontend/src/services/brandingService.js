import api from './api'

const allowedKinds = ['logo', 'cover']

function validateKind(kind) {
  if (!allowedKinds.includes(kind)) {
    throw new Error('Invalid business image type.')
  }
}

export async function getBrandingProfile(signal) {
  const response = await api.get('/provider/profile', {
    signal,
  })

  return response.data.provider
}

export async function uploadBusinessImage(kind, file) {
  validateKind(kind)

  const formData = new FormData()
  formData.append('image', file)

  const response = await api.post(
    `/provider/branding/${kind}`,
    formData
  )

  return response.data.provider
}

export async function removeBusinessImage(kind) {
  validateKind(kind)

  const response = await api.delete(
    `/provider/branding/${kind}`
  )

  return response.data.provider
}

export function resolveBrandingUrl(path) {
  if (!path) return null

  const baseURL = new URL(
    api.defaults.baseURL || '/api',
    window.location.origin
  )

  const url = new URL(path, baseURL.origin)

  if (url.origin !== baseURL.origin) {
    return null
  }

  return url.href
}

export async function getPrivateBrandingImage(path, signal) {
  const url = resolveBrandingUrl(path)

  if (!url) return null

  const response = await api.get(url, {
    responseType: 'blob',
    signal,
  })

  return response.data
}

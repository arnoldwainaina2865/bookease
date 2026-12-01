import api from './api'

export async function getBusinessLocation(signal) {
  const response = await api.get('/provider/profile', {
    signal,
  })

  return response.data.provider
}

export async function updateBusinessLocation(location) {
  const response = await api.put('/provider/profile', {
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
    ...(typeof location?.address === 'string'
      ? { location: location.address.trim() }
      : {}),
  })

  window.dispatchEvent(
    new Event('bookease:location-updated')
  )

  return response.data.provider
}

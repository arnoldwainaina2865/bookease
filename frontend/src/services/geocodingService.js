const API_KEY = import.meta.env.VITE_GEOAPIFY_API_KEY

export const isGeocodingConfigured = Boolean(API_KEY?.trim())

export async function searchLocations(query, signal) {
  const text = query.trim()

  if (text.length < 3) {
    throw new Error('Enter at least three characters.')
  }

  if (!isGeocodingConfigured) {
    throw new Error('Address search has not been configured.')
  }

  const params = new URLSearchParams({
    text,
    apiKey: API_KEY,
    format: 'json',
    limit: '5',
    filter: 'countrycode:ke',
    lang: 'en',
  })

  const response = await fetch(
    `https://api.geoapify.com/v1/geocode/search?${params}`,
    {
      signal,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }
  )

  if (response.status === 429) {
    throw new Error(
      'Address search limit reached. Please try again later.'
    )
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      'Address search authorization failed. Check the API configuration.'
    )
  }

  if (!response.ok) {
    throw new Error(
      'Address search is temporarily unavailable.'
    )
  }

  const data = await response.json()

  return (data.results || [])
    .filter(
      (item) =>
        Number.isFinite(item.lat) &&
        Number.isFinite(item.lon) &&
        Math.abs(item.lat) <= 90 &&
        Math.abs(item.lon) <= 180
    )
    .map((item, index) => ({
      id: item.place_id || `${item.lat}-${item.lon}-${index}`,
      label: item.formatted || item.address_line1 || 'Location',
      latitude: item.lat,
      longitude: item.lon,
    }))
}

export async function reverseGeocode(latitude, longitude, signal) {
  if (!isGeocodingConfigured) {
    throw new Error('Address detection has not been configured.')
  }

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    throw new Error('Invalid location coordinates.')
  }

  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    apiKey: API_KEY,
    format: 'json',
    lang: 'en',
  })

  const response = await fetch(
    `https://api.geoapify.com/v1/geocode/reverse?${params}`,
    {
      signal,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }
  )

  if (!response.ok) {
    throw new Error(
      'Unable to detect the address. Please enter it manually.'
    )
  }

  const data = await response.json()
  const result = data.results?.[0]

  if (!result?.formatted) {
    throw new Error(
      'No address was found. Please enter it manually.'
    )
  }

  return result.formatted
}

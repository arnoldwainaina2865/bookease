import api from './api'

// Retrieve publicly available services.
export async function getPublicServices({
  minPrice = '',
  maxPrice = '',
  sort = 'newest',
  search = '',
  category = '',
  location = '',
  page = 1,
  perPage = 12,
  signal,
} = {}) {
  const params = {
    page,
    per_page: perPage,
  }

  if (String(minPrice).trim()) params.min_price = minPrice
  if (String(maxPrice).trim()) params.max_price = maxPrice
  if (sort) params.sort = sort

  if (search.trim()) {
    params.search = search.trim()
  }

  if (category.trim()) {
    params.category = category.trim()
  }

  if (location.trim()) {
    params.location = location.trim()
  }

  const response = await api.get('/services/', {
    params,
    signal,
  })

  return response.data
}

// Retrieve available appointment slots.
export async function getPublicServiceAvailability(
  serviceId,
  date,
  signal
) {
  const response = await api.get(
    `/services/${serviceId}/availability`,
    {
      params: { date },
      signal,
    }
  )

  return response.data
}

// Retrieve public businesses independently of services.
export async function getPublicBusinesses({
  search = '',
  category = '',
  location = '',
  page = 1,
  perPage = 12,
  signal,
} = {}) {
  const response = await api.get('/services/providers', {
    params: {
      search: search.trim(),
      category: category.trim(),
      location: location.trim(),
      page,
      per_page: perPage,
    },
    signal,
  })

  return response.data
}

import api from './api'

export const createReview = async (data) => {
  const response = await api.post('/customer/reviews', data)
  return response.data
}

export const updateReview = async (reviewId, data) => {
  const response = await api.put(
    `/customer/reviews/${reviewId}`,
    data
  )
  return response.data
}

export const deleteReview = async (reviewId) => {
  const response = await api.delete(
    `/customer/reviews/${reviewId}`
  )
  return response.data
}

export const getCustomerReviews = async (params = {}) => {
  const response = await api.get('/customer/reviews', {
    params,
  })
  return response.data
}

export const getProviderReviews = async (params = {}) => {
  const response = await api.get('/provider/reviews', {
    params,
  })
  return response.data
}

export const getPublicReviews = async (providerId, params = {}) => {
  const response = await api.get(
    `/services/providers/${providerId}/reviews`,
    { params }
  )
  return response.data
}


export const getMarketplaceReviews = async (
  params = {},
  signal
) => {
  const response = await api.get('/services/reviews', {
    params,
    signal,
  })

  return response.data
}

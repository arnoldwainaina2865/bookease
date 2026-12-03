import api from './api'

export const getBusinessVisibility = async (signal) => {
  const response = await api.get(
    '/provider/account/visibility',
    { signal }
  )

  return response.data
}

export const updateBusinessVisibility = async (isAvailable) => {
  const response = await api.patch(
    '/provider/account/visibility',
    { is_available: isAvailable }
  )

  return response.data
}

export const requestAccountClosureChallenge = async () => {
  const response = await api.post(
    '/provider/account/closure/challenge'
  )

  return response.data
}

export const closeProviderAccount = async (data) => {
  const response = await api.post(
    '/provider/account/close',
    data
  )

  return response.data
}

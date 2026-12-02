import api from './api'

export async function uploadServiceImage(serviceId, file) {
  const formData = new FormData()
  formData.append('image', file)

  const response = await api.post(
    `/provider/services/${serviceId}/image`,
    formData
  )

  return response.data.service
}

export async function removeServiceImage(serviceId) {
  const response = await api.delete(
    `/provider/services/${serviceId}/image`
  )

  return response.data.service
}

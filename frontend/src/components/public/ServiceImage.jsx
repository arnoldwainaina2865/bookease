import BusinessImage from './BusinessImage'

export default function ServiceImage({
  service,
  privateImage = false,
  className = '',
  eager = false,
}) {
  return (
    <BusinessImage
      provider={{
        business_name: service?.name || 'Service',
        cover_url: service?.image_url || null,
      }}
      kind="cover"
      privateImage={privateImage}
      className={className}
      eager={eager}
    />
  )
}

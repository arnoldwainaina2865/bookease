export function hasCoordinates(business) {
  return (
    Number.isFinite(business?.latitude) &&
    Number.isFinite(business?.longitude) &&
    Math.abs(business.latitude) <= 90 &&
    Math.abs(business.longitude) <= 180
  )
}

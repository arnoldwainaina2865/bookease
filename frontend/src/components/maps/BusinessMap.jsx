import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { hasCoordinates } from './mapUtils'

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet'

import L from 'leaflet'

import 'leaflet/dist/leaflet.css'

import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

const DEFAULT_CENTER = [-1.286389, 36.817223]

const businessIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect?.({
        latitude: Number(event.latlng.lat.toFixed(6)),
        longitude: Number(
          L.Util.wrapNum(event.latlng.lng, [-180, 180]).toFixed(6)
        ),
      })
    },
  })

  return null
}

function EditableViewport({ location, recenterKey }) {
  const map = useMap()
  const latitude = location?.latitude
  const longitude = location?.longitude

  useEffect(() => {
    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    ) {
      map.setView(
        [latitude, longitude],
        Math.max(map.getZoom(), 17)
      )
    }
  }, [map, latitude, longitude, recenterKey])

  return null
}

function MapViewport({ businesses }) {
  const map = useMap()

  useEffect(() => {
    const points = businesses.map((business) => [
      business.latitude,
      business.longitude,
    ])

    if (points.length === 1) {
      map.setView(points[0], 15)
    } else if (points.length > 1) {
      map.fitBounds(points, {
        padding: [40, 40],
        maxZoom: 15,
      })
    }
  }, [map, businesses])

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })

    observer.observe(map.getContainer())

    return () => observer.disconnect()
  }, [map])

  return null
}

export default function BusinessMap({
  businesses = [],
  selectedLocation = null,
  onSelect,
  editable = false,
  recenterKey = 0,
  height = '400px',
}) {
  const mappedBusinesses = useMemo(
    () => businesses.filter(hasCoordinates),
    [businesses]
  )

  const selected = hasCoordinates(selectedLocation)
    ? selectedLocation
    : null

  const center = selected
    ? [selected.latitude, selected.longitude]
    : mappedBusinesses.length
      ? [
          mappedBusinesses[0].latitude,
          mappedBusinesses[0].longitude,
        ]
      : DEFAULT_CENTER

  return (
    <div
      className="relative isolate overflow-hidden rounded-card border border-border"
      role="region"
      aria-label={editable ? 'Business location editor' : 'Business location map'}
    >
      <MapContainer
        center={center}
        zoom={selected || mappedBusinesses.length ? 15 : 12}
        scrollWheelZoom={false}
        style={{ height, width: '100%' }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {!editable && (
          <MapViewport businesses={mappedBusinesses} />
        )}

        {editable && (
          <>
            <MapClickHandler onSelect={onSelect} />

            <EditableViewport
              location={selected}
              recenterKey={recenterKey}
            />
          </>
        )}

        {editable && selected && (
          <Marker
            position={[
              selected.latitude,
              selected.longitude,
            ]}
            icon={businessIcon}
            draggable={Boolean(onSelect)}
            eventHandlers={{
              dragend(event) {
                const position = event.target.getLatLng()

                onSelect?.({
                  latitude: Number(position.lat.toFixed(6)),
                  longitude: Number(
                    L.Util.wrapNum(position.lng, [-180, 180]).toFixed(6)
                  ),
                })
              },
            }}
          >
            <Popup>Your selected business location</Popup>
          </Marker>
        )}

        {!editable && mappedBusinesses.map((business) => (
          <Marker
            key={business.id}
            position={[
              business.latitude,
              business.longitude,
            ]}
            icon={businessIcon}
            title={business.business_name}
          >
            <Popup>
              <div className="min-w-[150px] space-y-2">
                <strong>{business.business_name}</strong>

                <p>{business.location}</p>

                <Link to={`/businesses/${business.id}`}>
                  View business
                </Link>

                <div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Get directions
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

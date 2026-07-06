import { useRef, useCallback } from 'react'
import Map, { NavigationControl, ScaleControl, GeolocateControl, Marker, Popup } from 'react-map-gl/maplibre'
import type { MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'

// Free basemap from CARTO (no token required)
const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

export interface ScoredLocation {
  id: string
  lng: number
  lat: number
  name: string
  score: number
  traffic: 'Low' | 'Medium' | 'High'
  population: number
  competition: 'Low' | 'Medium' | 'High'
}

interface MapWidgetProps {
  locations: ScoredLocation[]
  selectedId: string | null
  onSelectLocation: (id: string) => void
  centerLng?: number
  centerLat?: number
  zoom?: number
}

function scoreColor(score: number): string {
  if (score >= 80) return '#22c55e'  // green
  if (score >= 60) return '#f59e0b'  // amber
  return '#ef4444'                    // red
}

function scoreLabel(score: number): string {
  if (score >= 80) return 'Excellent'
  if (score >= 60) return 'Good'
  if (score >= 40) return 'Fair'
  return 'Poor'
}

export default function MapWidget({
  locations,
  selectedId,
  onSelectLocation,
  centerLng = 153.0251,
  centerLat = -27.4698,
  zoom = 11,
}: MapWidgetProps) {
  const mapRef = useRef<MapRef>(null)

  const handleMarkerClick = useCallback((id: string, lng: number, lat: number) => {
    onSelectLocation(id)
    mapRef.current?.flyTo({ center: [lng, lat], zoom: 13, duration: 800 })
  }, [onSelectLocation])

  const selected = locations.find(l => l.id === selectedId)

  return (
    <div className="w-full h-full rounded-xl overflow-hidden relative">
      <Map
        ref={mapRef}
        initialViewState={{ longitude: centerLng, latitude: centerLat, zoom }}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        attributionControl={false}
      >
        <NavigationControl position="top-right" />
        <ScaleControl position="bottom-right" />
        <GeolocateControl position="top-right" />

        {locations.map(loc => (
          <Marker
            key={loc.id}
            longitude={loc.lng}
            latitude={loc.lat}
            anchor="bottom"
            onClick={() => handleMarkerClick(loc.id, loc.lng, loc.lat)}
          >
            <div className="cursor-pointer relative group">
              {/* Score ring */}
              <div
                className="w-10 h-10 rounded-full border-4 flex items-center justify-center text-white font-bold text-xs shadow-lg transition-transform group-hover:scale-110"
                style={{
                  backgroundColor: scoreColor(loc.score),
                  borderColor: loc.id === selectedId ? '#fff' : 'transparent',
                  transform: loc.id === selectedId ? 'scale(1.2)' : 'scale(1)',
                }}
              >
                {loc.score}
              </div>
              {/* Tooltip on hover */}
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                {loc.name}
              </div>
            </div>
          </Marker>
        ))}

        {selected && (
          <Popup
            longitude={selected.lng}
            latitude={selected.lat}
            anchor="bottom"
            offset={48}
            onClose={() => onSelectLocation('')}
            closeButton={true}
            className="maplibre-popup"
          >
            <div className="p-2 min-w-[180px]">
              <p className="font-bold text-gray-900 text-sm mb-1">{selected.name}</p>
              <div className="flex items-center space-x-2 mb-2">
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-full text-white"
                  style={{ backgroundColor: scoreColor(selected.score) }}
                >
                  {selected.score} — {scoreLabel(selected.score)}
                </span>
              </div>
              <div className="space-y-1 text-xs text-gray-700">
                <div className="flex justify-between">
                  <span>Traffic</span>
                  <span className="font-medium">{selected.traffic}</span>
                </div>
                <div className="flex justify-between">
                  <span>Population (1km)</span>
                  <span className="font-medium">{selected.population.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Competition</span>
                  <span className="font-medium">{selected.competition}</span>
                </div>
              </div>
            </div>
          </Popup>
        )}
      </Map>

      {/* Score legend */}
      <div className="absolute bottom-8 left-4 bg-gray-900/90 backdrop-blur rounded-lg p-3 text-xs text-white">
        <p className="font-bold mb-1 text-gray-300">Score Legend</p>
        {[
          { color: '#22c55e', label: '80–100 Excellent' },
          { color: '#f59e0b', label: '60–79 Good' },
          { color: '#ef4444', label: '0–59 Fair/Poor' },
        ].map(item => (
          <div key={item.label} className="flex items-center space-x-2 mb-1">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

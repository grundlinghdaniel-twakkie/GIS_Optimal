import { useCallback, useEffect, useRef } from 'react'
import Map, { NavigationControl, ScaleControl, Marker, Popup } from 'react-map-gl/maplibre'
import type { MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { scoreColor, scoreLabel, type ScoredSite } from '../lib/sites'

// Free CARTO basemap — no token required
const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

interface MapWidgetProps {
  sites: ScoredSite[]
  selectedId: string | null
  onSelectSite: (id: string | null) => void
  /** Centre of the analysed area; map re-fits when this changes */
  center: { lat: number; lng: number }
}

export default function MapWidget({ sites, selectedId, onSelectSite, center }: MapWidgetProps) {
  const mapRef = useRef<MapRef>(null)

  // Re-fit whenever a new analysis lands
  useEffect(() => {
    if (sites.length === 0) return
    const lngs = sites.map(s => s.lng)
    const lats = sites.map(s => s.lat)
    mapRef.current?.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: { top: 90, bottom: 90, left: 420, right: 340 }, duration: 1400, maxZoom: 14 },
    )
  }, [sites])

  const handleMarkerClick = useCallback(
    (site: ScoredSite) => {
      onSelectSite(site.id)
      mapRef.current?.flyTo({ center: [site.lng, site.lat], duration: 700 })
    },
    [onSelectSite],
  )

  const selected = sites.find(s => s.id === selectedId)

  return (
    <div className="w-full h-full relative">
      <Map
        ref={mapRef}
        initialViewState={{ longitude: center.lng, latitude: center.lat, zoom: 12 }}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        attributionControl={false}
      >
        <NavigationControl position="top-right" />
        <ScaleControl position="bottom-right" />

        {sites.map(site => (
          <Marker
            key={site.id}
            longitude={site.lng}
            latitude={site.lat}
            anchor="center"
            onClick={e => {
              e.originalEvent.stopPropagation()
              handleMarkerClick(site)
            }}
          >
            <div className="cursor-pointer relative group">
              <div
                className="w-10 h-10 rounded-full border-[3px] flex items-center justify-center text-slate-950 font-bold text-xs shadow-xl transition-transform group-hover:scale-110"
                style={{
                  backgroundColor: scoreColor(site.score),
                  borderColor: site.id === selectedId ? '#ffffff' : 'rgba(2,6,23,0.55)',
                  transform: site.id === selectedId ? 'scale(1.22)' : undefined,
                  boxShadow: `0 0 20px ${scoreColor(site.score)}55`,
                }}
              >
                {site.score}
              </div>
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-slate-900 border border-white/10 text-white text-xs px-2.5 py-1 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                {site.name}
              </div>
            </div>
          </Marker>
        ))}

        {selected && (
          <Popup
            longitude={selected.lng}
            latitude={selected.lat}
            anchor="bottom"
            offset={30}
            onClose={() => onSelectSite(null)}
            closeButton
          >
            <div className="p-1.5 min-w-[200px]">
              <p className="font-bold text-white text-sm mb-1.5">{selected.name}</p>
              <span
                className="inline-block text-xs font-bold px-2 py-0.5 rounded-full text-slate-950 mb-2.5"
                style={{ backgroundColor: scoreColor(selected.score) }}
              >
                {selected.score} — {scoreLabel(selected.score)}
              </span>
              <div className="space-y-1.5 text-xs text-slate-300">
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Traffic (AADT)</span>
                  <span className="font-semibold text-white">{selected.detail.aadt.toLocaleString()}/day</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Population (1km)</span>
                  <span className="font-semibold text-white">{selected.detail.population1km.toLocaleString()}</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Competitors (500m)</span>
                  <span className="font-semibold text-white">{selected.detail.competitorsWithin500m}</span>
                </div>
              </div>
            </div>
          </Popup>
        )}
      </Map>

      {/* Score legend */}
      <div className="absolute bottom-8 right-4 bg-slate-900/85 backdrop-blur border border-white/10 rounded-xl p-3.5 text-xs text-white">
        <p className="font-semibold mb-2 text-slate-300">Site score</p>
        {[
          { color: '#34d399', label: '80–100 Excellent' },
          { color: '#fbbf24', label: '60–79 Good' },
          { color: '#f87171', label: '0–59 Fair / Poor' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-2 mb-1.5 last:mb-0">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="text-slate-300">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

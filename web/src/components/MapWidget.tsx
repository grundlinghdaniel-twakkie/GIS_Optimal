import { useCallback, useEffect, useRef, useState } from 'react'
import Map, { NavigationControl, ScaleControl, FullscreenControl, Marker, Popup, Source, Layer } from 'react-map-gl/maplibre'
import type { MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { scoreColor, scoreLabel, type ScoredSite } from '../lib/sites'
import { BASEMAPS, MAP_ATTRIBUTION, TILE_LAYERS, tileUrlTemplate, type BasemapKey } from '../lib/constants'

export interface LayerToggles {
  population: boolean
  competitors: boolean
  /** Getis-Ord Gi* hotspot surface for the active vertical (D-013) */
  hotspots: boolean
  /** SVM suitability probability surface for the active vertical (D-013) */
  suitability: boolean
}

interface MapWidgetProps {
  sites: ScoredSite[]
  selectedId: string | null
  onSelectSite: (id: string | null) => void
  /** Centre of the analysed area; map re-fits when this changes */
  center: { lat: number; lng: number }
  layers: LayerToggles
  /** POI category rendered as competitors (fast_food/cafe/restaurant/fuel) */
  competitorCategory: string
  /** Active vertical — filters the analytics hex grid (D-013) */
  business: string
}

export default function MapWidget({
  sites,
  selectedId,
  onSelectSite,
  center,
  layers,
  competitorCategory,
  business,
}: MapWidgetProps) {
  const mapRef = useRef<MapRef>(null)
  const [basemap, setBasemap] = useState<BasemapKey>('Dark')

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
        mapStyle={BASEMAPS[basemap]}
        style={{ width: '100%', height: '100%' }}
        attributionControl={{ compact: true, customAttribution: MAP_ATTRIBUTION }}
      >
        <NavigationControl position="top-right" />
        <FullscreenControl position="top-right" />
        <ScaleControl position="bottom-right" />

        {/* Real data layers from the local/deployed tile service (D-004).
            Sources stay mounted; visibility toggles via layout. */}
        <Source
          id="population"
          type="vector"
          tiles={[tileUrlTemplate('population')]}
          minzoom={TILE_LAYERS.population.minZoom}
          maxzoom={15}
        >
          <Layer
            id="population-fill"
            type="fill"
            source-layer={TILE_LAYERS.population.sourceLayer}
            layout={{ visibility: layers.population ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'population'], 0],
                0, 'rgba(52, 211, 153, 0.02)',
                4000, 'rgba(52, 211, 153, 0.12)',
                9000, 'rgba(52, 211, 153, 0.25)',
                15000, 'rgba(16, 185, 129, 0.4)',
                25000, 'rgba(6, 182, 212, 0.55)',
              ],
              'fill-outline-color': 'rgba(52, 211, 153, 0.25)',
            }}
          />
        </Source>

        {/* Spatial analytics hex grid (D-013): one source, two surfaces.
            Filtered to the active vertical exactly like competitor dots. */}
        <Source
          id="analytics"
          type="vector"
          tiles={[tileUrlTemplate('analytics')]}
          minzoom={TILE_LAYERS.analytics.minZoom}
          maxzoom={15}
        >
          {/* Getis-Ord Gi* z-score — diverging: blue cold spots (market
              gaps), red hot spots (established competitor clusters) */}
          <Layer
            id="hotspot-fill"
            type="fill"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={['==', ['get', 'business'], business]}
            layout={{ visibility: layers.hotspots ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'gi_z'], 0],
                -2.576, 'rgba(59, 130, 246, 0.55)',
                -1.645, 'rgba(59, 130, 246, 0.28)',
                0, 'rgba(148, 163, 184, 0)',
                1.645, 'rgba(251, 146, 60, 0.28)',
                2.576, 'rgba(239, 68, 68, 0.55)',
              ],
            }}
          />
          {/* SVM suitability probability, 0–1 */}
          <Layer
            id="suitability-fill"
            type="fill"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={['==', ['get', 'business'], business]}
            layout={{ visibility: layers.suitability ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'suitability'], 0],
                0.05, 'rgba(6, 182, 212, 0)',
                0.3, 'rgba(6, 182, 212, 0.2)',
                0.6, 'rgba(6, 182, 212, 0.4)',
                0.85, 'rgba(52, 211, 153, 0.55)',
                1, 'rgba(52, 211, 153, 0.72)',
              ],
            }}
          />
        </Source>

        <Source
          id="pois"
          type="vector"
          tiles={[tileUrlTemplate('pois')]}
          minzoom={TILE_LAYERS.pois.minZoom}
          maxzoom={15}
        >
          <Layer
            id="competitor-dots"
            type="circle"
            source-layer={TILE_LAYERS.pois.sourceLayer}
            filter={['==', ['get', 'category'], competitorCategory]}
            layout={{ visibility: layers.competitors ? 'visible' : 'none' }}
            paint={{
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2, 14, 5],
              'circle-color': '#f87171',
              'circle-opacity': 0.85,
              'circle-stroke-width': 1,
              'circle-stroke-color': 'rgba(2, 6, 23, 0.8)',
            }}
          />
        </Source>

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

      {/* Basemap switcher */}
      <div className="absolute bottom-[172px] right-4 flex flex-col gap-0 rounded-xl overflow-hidden border border-white/10 bg-slate-900/85 backdrop-blur text-xs">
        {(Object.keys(BASEMAPS) as BasemapKey[]).map(key => (
          <button
            key={key}
            onClick={() => setBasemap(key)}
            className={`px-3 py-1.5 text-left transition ${
              basemap === key ? 'bg-emerald-400/15 text-emerald-300 font-semibold' : 'text-slate-400 hover:text-white'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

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
        {layers.competitors && (
          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/10">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/90" />
            <span className="text-slate-300">Competitors</span>
          </div>
        )}
        {layers.hotspots && (
          <div className="mt-2 pt-2 border-t border-white/10">
            <p className="text-slate-400 mb-1">Gi* hotspots</p>
            <div className="flex items-center gap-1.5">
              <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-blue-500/70 via-slate-500/20 to-red-500/70" />
              <span className="text-slate-300">gap → cluster</span>
            </div>
          </div>
        )}
        {layers.suitability && (
          <div className="mt-2 pt-2 border-t border-white/10">
            <p className="text-slate-400 mb-1">SVM suitability</p>
            <div className="flex items-center gap-1.5">
              <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-cyan-500/10 via-cyan-400/50 to-emerald-400/80" />
              <span className="text-slate-300">low → high</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

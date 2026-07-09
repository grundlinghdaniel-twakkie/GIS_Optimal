import { useCallback, useEffect, useRef, useState } from 'react'
import Map, { NavigationControl, ScaleControl, FullscreenControl, Marker, Popup, Source, Layer } from 'react-map-gl/maplibre'
import type { MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { scoreColor, scoreLabel, type ScoredSite } from '../lib/sites'
import { BASEMAPS, MAP_ATTRIBUTION, TILE_LAYERS, tileUrlTemplate, type BasemapKey } from '../lib/constants'

/** The two analysis surfaces are mutually exclusive by design (D-015):
 * stacked translucent hex fills hide each other and read as one blob. */
export type AnalysisSurface = 'opportunity' | 'hotspots' | 'none'

export interface LayerToggles {
  population: boolean
  competitors: boolean
  /** Which spatial-statistics surface is painted (D-013/D-015) */
  analysis: AnalysisSurface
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

        {/* Spatial analytics hex grid (D-013/D-015): one source, two
            mutually exclusive surfaces, filtered to the active vertical
            exactly like competitor dots. */}
        <Source
          id="analytics"
          type="vector"
          tiles={[tileUrlTemplate('analytics')]}
          minzoom={TILE_LAYERS.analytics.minZoom}
          maxzoom={15}
        >
          {/* Opportunity (flagship, D-015): SVM suitability discounted by
              existing same-category presence — suitable-but-unserved cells
              glow, everything else stays transparent. Sparse by design
              (~6% of cells clear 0.5), so it reads as "build here". */}
          <Layer
            id="opportunity-fill"
            type="fill"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={['==', ['get', 'business'], business]}
            layout={{ visibility: layers.analysis === 'opportunity' ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'opportunity'], 0],
                0.3, 'rgba(6, 182, 212, 0)',
                0.45, 'rgba(6, 182, 212, 0.3)',
                0.6, 'rgba(45, 212, 191, 0.45)',
                0.8, 'rgba(52, 211, 153, 0.62)',
                0.97, 'rgba(110, 231, 183, 0.8)',
              ],
              'fill-outline-color': 'rgba(52, 211, 153, 0.25)',
            }}
          />
          {/* Crisp borders on build-ready cells so the surface pops */}
          <Layer
            id="opportunity-outline"
            type="line"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={[
              'all',
              ['==', ['get', 'business'], business],
              ['>=', ['coalesce', ['get', 'opportunity'], 0], 0.6],
            ]}
            layout={{ visibility: layers.analysis === 'opportunity' ? 'visible' : 'none' }}
            paint={{
              'line-color': 'rgba(110, 231, 183, 0.85)',
              'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 13, 1.6],
            }}
          />
          {/* Getis-Ord Gi* market structure — diverging, spanning the real
              z range (metro cores reach z≈90, so a ramp capped at the 2.576
              significance break saturates into a blanket; these stops keep
              spatial structure visible). Blue = significant cold spot
              (market gap), red = established competitor cluster. */}
          <Layer
            id="hotspot-fill"
            type="fill"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={['==', ['get', 'business'], business]}
            layout={{ visibility: layers.analysis === 'hotspots' ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'gi_z'], 0],
                -8, 'rgba(59, 130, 246, 0.6)',
                -1.645, 'rgba(59, 130, 246, 0.22)',
                -1.644, 'rgba(148, 163, 184, 0)',
                1.644, 'rgba(148, 163, 184, 0)',
                1.645, 'rgba(251, 191, 36, 0.18)',
                5, 'rgba(251, 146, 60, 0.34)',
                15, 'rgba(248, 113, 113, 0.5)',
                45, 'rgba(220, 38, 38, 0.68)',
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
                  // On-market listings get a gold ring (D-017)
                  borderColor:
                    site.id === selectedId
                      ? '#ffffff'
                      : site.listing
                        ? '#fcd34d'
                        : 'rgba(2,6,23,0.55)',
                  transform: site.id === selectedId ? 'scale(1.22)' : undefined,
                  boxShadow: `0 0 20px ${scoreColor(site.score)}55`,
                }}
              >
                {site.score}
              </div>
              {site.listing && (
                <span className="absolute -top-1.5 -right-1.5 text-[8px] font-black bg-amber-300 text-slate-950 rounded-full px-1 py-px shadow">
                  $
                </span>
              )}
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-slate-900 border border-white/10 text-white text-xs px-2.5 py-1 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                {site.name}
                {site.listing && <span className="text-amber-300 font-semibold"> · on market</span>}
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

      {/* Active analysis surface pill — unmissable feedback that a layer
          switch actually changed the map (D-015 crispness) */}
      {layers.analysis !== 'none' && (
        <div
          key={`${layers.analysis}-${business}`}
          className="absolute top-[76px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2.5 px-4 py-2 rounded-full bg-slate-950/85 backdrop-blur border border-cyan-400/30 shadow-xl animate-[fadeSlide_.45s_ease]"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              layers.analysis === 'opportunity' ? 'bg-emerald-400' : 'bg-red-400'
            }`}
          />
          <span className="text-xs font-semibold text-white">
            {layers.analysis === 'opportunity' ? 'Opportunity surface' : 'Gi* market structure'}
          </span>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            {layers.analysis === 'opportunity'
              ? 'SVM-suitable cells nobody serves — build here'
              : 'blue gap → red competitor cluster'}
          </span>
        </div>
      )}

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
        {sites.some(s => s.listing) && (
          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/10">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-300 bg-slate-800" />
            <span className="text-slate-300">On-market listing</span>
          </div>
        )}
        {layers.competitors && (
          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/10">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/90" />
            <span className="text-slate-300">Competitors</span>
          </div>
        )}
        {layers.analysis === 'opportunity' && (
          <div className="mt-2 pt-2 border-t border-white/10">
            <p className="text-slate-400 mb-1">Opportunity (SVM, unserved)</p>
            <div className="flex items-center gap-1.5">
              <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-cyan-500/10 via-teal-400/50 to-emerald-300/80" />
              <span className="text-slate-300">suitable → build-ready</span>
            </div>
          </div>
        )}
        {layers.analysis === 'hotspots' && (
          <div className="mt-2 pt-2 border-t border-white/10">
            <p className="text-slate-400 mb-1">Gi* market structure</p>
            <div className="flex items-center gap-1.5">
              <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-blue-500/70 via-slate-500/10 to-red-600/80" />
              <span className="text-slate-300">gap → cluster</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import Map, { NavigationControl, ScaleControl, FullscreenControl, Marker, Popup, Source, Layer } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { scoreColor, scoreLabel, type ScoredSite } from '../lib/sites'
import { BASEMAPS, MAP_ATTRIBUTION, TILE_LAYERS, tileUrlTemplate, type BasemapKey } from '../lib/constants'

/** MVT properties of one analytics hex, shown in the click-to-inspect
 * popup (D-019). Values come straight from the tile feature. */
interface CellProps {
  business: string
  gi_z: number
  gi_p: number
  hotspot_class: string
  suitability: number
  competitor_count: number
  opportunity: number
  /** OLS demand gap: predicted − actual log1p(competitors); + = underserved */
  ols_gap: number
  aadt_mean: number
  population: number
}

/** MVT properties of one TMR traffic count point */
interface TrafficProps {
  aadt: number
  description: string
}

/** Every analysis fill plus traffic points are inspectable; only visible
 * layers yield features, and the topmost (traffic dots) wins. */
const INSPECTABLE_LAYERS = [
  'traffic-dots',
  'opportunity-fill',
  'suitability-fill',
  'hotspot-fill',
  'demand-fill',
]

/** The analysis surfaces are mutually exclusive by design (D-015):
 * stacked translucent hex fills hide each other and read as one blob. */
export type AnalysisSurface = 'opportunity' | 'suitability' | 'hotspots' | 'demand' | 'none'

/** Toggleable map layers (ArcGIS-style layer list on /analyze). The three
 * criterion-linked overlays (traffic/population/competitors) also gate
 * their criterion's weight in the composite — hiding a layer removes it
 * from the model (owner-directed coupling, 2026-07-09). */
export interface LayerToggles {
  /** Ranked candidate-site markers */
  sites: boolean
  competitors: boolean
  traffic: boolean
  population: boolean
  income: boolean
  /** Which spatial-statistics surface is painted (D-013/D-015) */
  analysis: AnalysisSurface
}

export const SURFACE_META: Record<Exclude<AnalysisSurface, 'none'>, {
  title: string
  hint: string
  dotClass: string
}> = {
  opportunity: {
    title: 'Opportunity zones',
    hint: 'high-rated locations no competitor serves — build here',
    dotClass: 'bg-emerald-400',
  },
  suitability: {
    title: 'Suitability model',
    hint: 'machine-learned fit of every 1 km cell for this business',
    dotClass: 'bg-cyan-400',
  },
  hotspots: {
    title: 'Competition hotspots',
    hint: 'red competitor cluster → blue market gap',
    dotClass: 'bg-red-400',
  },
  demand: {
    title: 'Demand gap — regression',
    hint: 'teal cells: fundamentals predict more sites than exist today',
    dotClass: 'bg-teal-400',
  },
}

interface MapWidgetProps {
  sites: ScoredSite[]
  selectedId: string | null
  onSelectSite: (id: string | null) => void
  /** Centre of the analysed area; map re-fits when this changes */
  center: { lat: number; lng: number }
  layers: LayerToggles
  /** POI category rendered as competitors (fuel/charging_station/…) */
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
  // Click-to-inspect analysis cell (D-019)
  const [cell, setCell] = useState<{ lng: number; lat: number; props: CellProps } | null>(null)
  // Click-to-inspect traffic count point
  const [trafficPt, setTrafficPt] = useState<{ lng: number; lat: number; props: TrafficProps } | null>(null)
  const [hoveringFeature, setHoveringFeature] = useState(false)

  const handleMapClick = useCallback(
    (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0]
      if (!feature) {
        setCell(null)
        setTrafficPt(null)
        return
      }
      onSelectSite(null) // one popup at a time
      if (feature.layer.id === 'traffic-dots') {
        setCell(null)
        setTrafficPt({ lng: e.lngLat.lng, lat: e.lngLat.lat, props: feature.properties as unknown as TrafficProps })
      } else {
        setTrafficPt(null)
        setCell({ lng: e.lngLat.lng, lat: e.lngLat.lat, props: feature.properties as unknown as CellProps })
      }
    },
    [onSelectSite],
  )

  // Popups belong to the layer they were opened on
  useEffect(() => setCell(null), [layers.analysis, business])
  useEffect(() => {
    if (!layers.traffic) setTrafficPt(null)
  }, [layers.traffic])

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
      setCell(null) // one popup at a time
      setTrafficPt(null)
      onSelectSite(site.id)
      mapRef.current?.flyTo({ center: [site.lng, site.lat], duration: 700 })
    },
    [onSelectSite],
  )

  const selected = layers.sites ? sites.find(s => s.id === selectedId) : undefined
  const surface = layers.analysis !== 'none' ? SURFACE_META[layers.analysis] : null

  // Sites the OLS regression says this cell's fundamentals support:
  // expm1(log1p(actual) + gap) inverts the model's log1p target.
  const cellDemand = cell
    ? Math.max(
        0,
        Math.round(
          Math.expm1(Math.log1p(cell.props.competitor_count ?? 0) + (cell.props.ols_gap ?? 0)),
        ),
      )
    : 0

  return (
    <div className="w-full h-full relative">
      <Map
        ref={mapRef}
        initialViewState={{ longitude: center.lng, latitude: center.lat, zoom: 12 }}
        mapStyle={BASEMAPS[basemap]}
        style={{ width: '100%', height: '100%' }}
        attributionControl={{ compact: true, customAttribution: MAP_ATTRIBUTION }}
        interactiveLayerIds={INSPECTABLE_LAYERS}
        cursor={hoveringFeature ? 'pointer' : 'grab'}
        onClick={handleMapClick}
        onMouseEnter={() => setHoveringFeature(true)}
        onMouseLeave={() => setHoveringFeature(false)}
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
          {/* Residents per SA2 — cool blue so the emerald analysis surfaces
              stay legible above it */}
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
                0, 'rgba(56, 189, 248, 0.02)',
                4000, 'rgba(56, 189, 248, 0.12)',
                9000, 'rgba(56, 189, 248, 0.24)',
                15000, 'rgba(59, 130, 246, 0.38)',
                25000, 'rgba(37, 99, 235, 0.55)',
              ],
              'fill-outline-color': 'rgba(56, 189, 248, 0.25)',
            }}
          />
          {/* Median personal income ($/wk, ABS G02) on the same SA2 polygons */}
          <Layer
            id="income-fill"
            type="fill"
            source-layer={TILE_LAYERS.population.sourceLayer}
            layout={{ visibility: layers.income ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'median_income'], 0],
                0, 'rgba(167, 139, 250, 0)',
                400, 'rgba(167, 139, 250, 0.08)',
                650, 'rgba(167, 139, 250, 0.2)',
                850, 'rgba(147, 112, 246, 0.34)',
                1100, 'rgba(139, 92, 246, 0.48)',
                1400, 'rgba(124, 58, 237, 0.62)',
              ],
              'fill-outline-color': 'rgba(167, 139, 250, 0.3)',
            }}
          />
        </Source>

        {/* Spatial analytics hex grid (D-013/D-015): one source, three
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
          {/* Raw SVM suitability — the model's fit before the competition
              discount. Broader than Opportunity by design: this is "where
              the vertical works", not "where nobody serves it yet". */}
          <Layer
            id="suitability-fill"
            type="fill"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={['==', ['get', 'business'], business]}
            layout={{ visibility: layers.analysis === 'suitability' ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'suitability'], 0],
                0.25, 'rgba(34, 211, 238, 0)',
                0.45, 'rgba(34, 211, 238, 0.16)',
                0.65, 'rgba(34, 211, 238, 0.32)',
                0.85, 'rgba(34, 211, 238, 0.5)',
                0.97, 'rgba(103, 232, 249, 0.72)',
              ],
              'fill-outline-color': 'rgba(34, 211, 238, 0.22)',
            }}
          />
          {/* OLS demand gap — the regression surface. Diverging around 0:
              teal = fundamentals predict more sites than exist (underserved),
              orange = more sites than fundamentals justify. Stops tuned to
              the fuel/EV gap distributions (p95≈0.1, p99≈0.4, max≈1.5). */}
          <Layer
            id="demand-fill"
            type="fill"
            source-layer={TILE_LAYERS.analytics.sourceLayer}
            filter={['==', ['get', 'business'], business]}
            layout={{ visibility: layers.analysis === 'demand' ? 'visible' : 'none' }}
            paint={{
              'fill-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'ols_gap'], 0],
                -1.2, 'rgba(251, 146, 60, 0.55)',
                -0.35, 'rgba(251, 146, 60, 0.25)',
                -0.08, 'rgba(148, 163, 184, 0)',
                0.08, 'rgba(148, 163, 184, 0)',
                0.15, 'rgba(45, 212, 191, 0.28)',
                0.4, 'rgba(45, 212, 191, 0.5)',
                1.0, 'rgba(20, 184, 166, 0.75)',
              ],
              'fill-outline-color': 'rgba(45, 212, 191, 0.2)',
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

        {/* TMR traffic counts — AADT-graded points, clickable */}
        <Source
          id="traffic"
          type="vector"
          tiles={[tileUrlTemplate('traffic')]}
          minzoom={TILE_LAYERS.traffic.minZoom}
          maxzoom={15}
        >
          <Layer
            id="traffic-dots"
            type="circle"
            source-layer={TILE_LAYERS.traffic.sourceLayer}
            layout={{ visibility: layers.traffic ? 'visible' : 'none' }}
            paint={{
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 14, 4.5],
              'circle-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'aadt'], 0],
                0, '#fde047',
                8000, '#fbbf24',
                20000, '#fb923c',
                45000, '#ef4444',
              ],
              'circle-opacity': 0.78,
              'circle-stroke-width': 0.5,
              'circle-stroke-color': 'rgba(2, 6, 23, 0.7)',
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

        {layers.sites &&
          sites.map(site => (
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

        {/* Click-to-inspect analysis cell (D-019): the statistics behind
            the surface, straight from the tile feature */}
        {cell && (
          <Popup
            longitude={cell.lng}
            latitude={cell.lat}
            anchor="top"
            offset={10}
            onClose={() => setCell(null)}
            closeButton
            maxWidth="270px"
          >
            <div className="p-1.5 min-w-[210px]">
              <p className="text-[10px] font-semibold text-cyan-300 uppercase tracking-wider mb-1.5">
                Analysis cell · 1 km hex
              </p>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl font-bold text-white">
                  {Math.round((cell.props.opportunity ?? 0) * 100)}
                </span>
                <span className="text-xs text-slate-400 leading-tight">
                  opportunity
                  <br />
                  score
                </span>
                <span
                  className={`ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    cell.props.hotspot_class?.startsWith('hot')
                      ? 'bg-red-400/10 text-red-300 border-red-400/25'
                      : cell.props.hotspot_class?.startsWith('cold')
                        ? 'bg-blue-400/10 text-blue-300 border-blue-400/25'
                        : 'bg-slate-700/40 text-slate-400 border-white/10'
                  }`}
                >
                  {cell.props.hotspot_class ?? 'n/a'}
                </span>
              </div>
              <div className="space-y-1 text-xs text-slate-300">
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">SVM suitability</span>
                  <span className="font-semibold text-white">
                    {Math.round((cell.props.suitability ?? 0) * 100)}/100
                  </span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Gi* z-score</span>
                  <span className="font-semibold text-white">{(cell.props.gi_z ?? 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Competitors in cell</span>
                  <span className="font-semibold text-white">{cell.props.competitor_count ?? 0}</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span
                    className="text-slate-400"
                    title="OLS regression: sites the demand fundamentals (traffic, population, income, nearby activity) support, vs sites that exist"
                  >
                    Regression demand
                  </span>
                  <span className="font-semibold text-white">
                    ≈{cellDemand} site{cellDemand === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Residents</span>
                  <span className="font-semibold text-white">
                    {Math.round(cell.props.population ?? 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-slate-400">Mean AADT</span>
                  <span className="font-semibold text-white">
                    {Math.round(cell.props.aadt_mean ?? 0).toLocaleString()}/day
                  </span>
                </div>
              </div>
            </div>
          </Popup>
        )}

        {/* Click-to-inspect TMR traffic count */}
        {trafficPt && (
          <Popup
            longitude={trafficPt.lng}
            latitude={trafficPt.lat}
            anchor="top"
            offset={8}
            onClose={() => setTrafficPt(null)}
            closeButton
            maxWidth="260px"
          >
            <div className="p-1.5 min-w-[180px]">
              <p className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider mb-1">
                Traffic count · TMR
              </p>
              <p className="text-2xl font-bold text-white leading-none">
                {Math.round(trafficPt.props.aadt ?? 0).toLocaleString()}
                <span className="text-xs font-medium text-slate-400"> veh/day</span>
              </p>
              {trafficPt.props.description && (
                <p className="text-xs text-slate-300 mt-1.5">{trafficPt.props.description}</p>
              )}
            </div>
          </Popup>
        )}

        {selected && (
          <Popup
            longitude={selected.lng}
            latitude={selected.lat}
            anchor="bottom"
            offset={30}
            onClose={() => onSelectSite(null)}
            closeButton
          >
            <div className="p-1.5 min-w-[210px]">
              <p className="font-bold text-white text-sm mb-1.5">{selected.name}</p>
              <span
                className="inline-block text-xs font-bold px-2 py-0.5 rounded-full text-slate-950 mb-2.5"
                style={{ backgroundColor: scoreColor(selected.score) }}
              >
                {selected.score} — {scoreLabel(selected.score)}
              </span>

              {/* On-market advert (D-019): what it is, how it's offered, link */}
              {selected.listing && (
                <div className="mb-2.5 p-2 rounded-lg bg-amber-400/10 border border-amber-400/30">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-950 bg-amber-300 rounded-full px-1.5 py-px">
                      {selected.listing.listingType === 'sale'
                        ? 'For sale'
                        : selected.listing.listingType === 'rent'
                          ? 'For rent'
                          : 'For lease'}
                    </span>
                    {selected.listing.propertyType && (
                      <span className="text-[10px] text-amber-200/90">{selected.listing.propertyType}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-200">
                    {[
                      selected.listing.areaSqm && `${selected.listing.areaSqm.toLocaleString()} m²`,
                      selected.listing.rentPa && `$${selected.listing.rentPa.toLocaleString()}/yr`,
                    ]
                      .filter(Boolean)
                      .join(' · ') || selected.listing.address}
                  </p>
                  {selected.listing.url ? (
                    <a
                      href={selected.listing.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-amber-300 hover:text-amber-200"
                    >
                      View listing →
                    </a>
                  ) : (
                    selected.listing.source === 'sample' && (
                      <p className="text-[10px] text-slate-500">Sample listing — live feed pending</p>
                    )
                  )}
                </div>
              )}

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

      {/* Active analysis surface pill — unmissable feedback that a process
          switch actually changed the map (D-015 crispness) */}
      {surface && (
        <div
          key={`${layers.analysis}-${business}`}
          className="absolute top-[76px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2.5 px-4 py-2 rounded-full bg-slate-950/85 backdrop-blur border border-cyan-400/30 shadow-xl animate-[fadeSlide_.45s_ease]"
        >
          <span className={`w-2 h-2 rounded-full ${surface.dotClass}`} />
          <span className="text-xs font-semibold text-white">{surface.title}</span>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            {surface.hint}
            {' · '}
            <span className="text-cyan-300/90">click a cell for its statistics</span>
          </span>
        </div>
      )}

      {/* Legend card — basemap switcher in the header so the two never
          collide as legend entries grow */}
      {/* bottom-20 clears the MapLibre scale control below it */}
      <div className="absolute bottom-20 right-4 w-[190px] bg-slate-900/90 backdrop-blur border border-white/10 rounded-xl text-xs text-white overflow-hidden">
        <div className="flex items-center justify-between px-3 pt-2.5 pb-2 border-b border-white/10">
          <p className="font-semibold text-slate-300">Legend</p>
          <div className="flex rounded-md overflow-hidden border border-white/10">
            {(Object.keys(BASEMAPS) as BasemapKey[]).map(key => (
              <button
                key={key}
                onClick={() => setBasemap(key)}
                title={`${key} basemap`}
                className={`px-1.5 py-0.5 text-[10px] transition ${
                  basemap === key
                    ? 'bg-emerald-400/20 text-emerald-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {key[0]}
              </button>
            ))}
          </div>
        </div>
        <div className="p-3 space-y-1.5 max-h-[42vh] overflow-y-auto dark-scroll">
          {layers.sites && (
            <>
              <p className="text-slate-400 text-[11px]">Site score</p>
              {[
                { color: '#34d399', label: '80–100 Excellent' },
                { color: '#fbbf24', label: '60–79 Good' },
                { color: '#f87171', label: '0–59 Fair / Poor' },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-300">{item.label}</span>
                </div>
              ))}
              {sites.some(s => s.listing) && (
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-300 bg-slate-800 shrink-0" />
                  <span className="text-slate-300">On-market listing</span>
                </div>
              )}
            </>
          )}
          {layers.competitors && (
            <div className="flex items-center gap-2 pt-1.5 border-t border-white/10">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400/90 shrink-0" />
              <span className="text-slate-300">Competitors</span>
            </div>
          )}
          {layers.traffic && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Traffic (AADT) · zoom 10+</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-yellow-300 via-amber-400 to-red-500 shrink-0" />
                <span className="text-slate-300">quiet → 45k+/day</span>
              </div>
            </div>
          )}
          {layers.population && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Population / SA2</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-sky-400/10 via-sky-400/40 to-blue-600/70 shrink-0" />
                <span className="text-slate-300">low → 25k+</span>
              </div>
            </div>
          )}
          {layers.income && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Median income ($/wk)</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-violet-400/10 via-violet-400/40 to-violet-600/70 shrink-0" />
                <span className="text-slate-300">$400 → $1,400+</span>
              </div>
            </div>
          )}
          {layers.analysis === 'opportunity' && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Opportunity zones</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-cyan-500/10 via-teal-400/50 to-emerald-300/80 shrink-0" />
                <span className="text-slate-300">suitable → build-ready</span>
              </div>
            </div>
          )}
          {layers.analysis === 'suitability' && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Suitability model</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-cyan-400/10 via-cyan-400/45 to-cyan-300/80 shrink-0" />
                <span className="text-slate-300">low → high fit</span>
              </div>
            </div>
          )}
          {layers.analysis === 'hotspots' && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Competition hotspots</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-blue-500/70 via-slate-500/10 to-red-600/80 shrink-0" />
                <span className="text-slate-300">gap → cluster</span>
              </div>
            </div>
          )}
          {layers.analysis === 'demand' && (
            <div className="pt-1.5 border-t border-white/10">
              <p className="text-slate-400 text-[11px] mb-1">Demand gap (regression)</p>
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-2 rounded-sm bg-gradient-to-r from-orange-400/50 via-slate-500/10 to-teal-500/80 shrink-0" />
                <span className="text-slate-300">crowded → underserved</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

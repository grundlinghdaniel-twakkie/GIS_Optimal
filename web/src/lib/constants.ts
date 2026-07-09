// Web-tier constants (D-009: no magic strings). The API base defaults to
// same-origin: vite.config.ts proxies /sites and /tiles to the local scoring
// service, so the app works identically on localhost, forwarded codespace
// ports and tunnels. Deployed environments point VITE_API_URL at the API.

export const API_BASE: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? ''

export const API_PATHS = {
  sites: '/sites/',
  tiles: '/tiles',
} as const

/** MapLibre raster/vector tile URL template for a registry layer id.
 * MapLibre requires absolute tile URLs (it won't resolve them against the
 * page), so the same-origin default is expanded via window.location. */
export function tileUrlTemplate(layerId: TileLayerId): string {
  const base = API_BASE || (typeof window !== 'undefined' ? window.location.origin : '')
  return `${base}${API_PATHS.tiles}/${layerId}/{z}/{x}/{y}`
}

/** Must match handlers/src/tiles/registry.ts ids */
export type TileLayerId = 'population' | 'pois' | 'traffic' | 'analytics'

export const TILE_LAYERS: Record<TileLayerId, { sourceLayer: string; minZoom: number }> = {
  population: { sourceLayer: 'population', minZoom: 3 },
  pois: { sourceLayer: 'pois', minZoom: 9 },
  traffic: { sourceLayer: 'traffic', minZoom: 10 },
  // Spatial analytics hex grid (D-013): Gi* hotspots + SVM suitability,
  // one layer with a `business` property filtered client-side
  analytics: { sourceLayer: 'analytics', minZoom: 6 },
}

/** Response header carrying the API's data state (see handlers config) */
export const DATA_STATE_HEADER = 'x-cartolith-data'

/** How long we wait for the live API before falling back to the mock.
 * Generous: first load contends with tile fetches on slow devices, and the
 * production DB (Neon) can cold-start from scale-to-zero (D-005). */
export const API_TIMEOUT_MS = 15_000

/** Map attribution required by our licences (data/MANIFEST.md) */
export const MAP_ATTRIBUTION =
  '© OpenStreetMap contributors · ABS Census 2021 · © State of Queensland (TMR)'

/** Pricing (AUD) — single source of truth for every price shown
 * (D-014/D-016). The product is the Fuel & EV comprehensive suburb GIS
 * report; other verticals are consultancy engagements (custom pricing). */
export const PRICES = {
  /** Fuel & EV comprehensive suburb GIS report — one price, both verticals */
  report: 399,
} as const

/** Headline data/model figures used in marketing copy (D-009: one source of
 * truth). Update after a full ETL run changes them materially. */
export const DATA_STATS = {
  analysisCells: '25,000+',
  trafficPoints: '70,760',
  pois: '9,700+',
  sa2Areas: 546,
  svmAucRange: '0.94–0.98',
  /** OSM fuel stations + EV chargers (D-018 splits chargers DC-fast vs AC) */
  stationsChargers: '1,956',
} as const

/** Free CARTO basemaps — keys are UI labels */
export const BASEMAPS = {
  Dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  Light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  Streets: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
} as const

export type BasemapKey = keyof typeof BASEMAPS

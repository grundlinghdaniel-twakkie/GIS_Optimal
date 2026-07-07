// Web-tier constants (D-009: no magic strings). The API base is overridable
// per environment; local default matches `yarn dev` in handlers/.

export const API_BASE: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000'

export const API_PATHS = {
  sites: '/sites/',
  tiles: '/tiles',
} as const

/** MapLibre raster/vector tile URL template for a registry layer id */
export function tileUrlTemplate(layerId: TileLayerId): string {
  return `${API_BASE}${API_PATHS.tiles}/${layerId}/{z}/{x}/{y}`
}

/** Must match handlers/src/tiles/registry.ts ids */
export type TileLayerId = 'population' | 'pois' | 'traffic'

export const TILE_LAYERS: Record<TileLayerId, { sourceLayer: string; minZoom: number }> = {
  population: { sourceLayer: 'population', minZoom: 3 },
  pois: { sourceLayer: 'pois', minZoom: 9 },
  traffic: { sourceLayer: 'traffic', minZoom: 10 },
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

/** Pricing (AUD) — single source of truth for every price shown (D-012) */
export const PRICES = {
  /** Full report for self-serve verticals (takeaway, café, restaurant) */
  report: 39,
  /** Fuel & EV specialist tier: full tool access + reports */
  specialist: 99,
} as const

/** Free CARTO basemaps — keys are UI labels */
export const BASEMAPS = {
  Dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  Light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  Streets: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
} as const

export type BasemapKey = keyof typeof BASEMAPS

// Core domain types. ScoredSite is the contract between the web app and the
// scoring backend: `GET /api/sites` (Milestone 2, docs/SPEC.md) must return
// this exact shape. The client mock in scoring.ts implements it today.

export type BusinessType = 'qsr' | 'cafe' | 'restaurant' | 'fuel'

export interface SiteCriteria {
  /** 0–100. Nearby annual average daily traffic, normalised. */
  traffic: number
  /** 0–100. Resident population within 1km, normalised. */
  population: number
  /** 0–100. Higher = fewer competitors within 500m. */
  competition: number
  /** 0–100. Road access, corner position, turn-in ease. */
  accessibility: number
}

export interface ScoredSite {
  id: string
  lng: number
  lat: number
  /** Human label, e.g. "Site A · 1.2km NE" */
  name: string
  /** Weighted composite, 0–100 */
  score: number
  criteria: SiteCriteria
  /** Raw supporting figures shown in popups/panels */
  detail: {
    aadt: number // vehicles/day on nearest counted road
    population1km: number
    competitorsWithin500m: number
  }
}

export interface AnalysisResult {
  /** Echo of the analysed area */
  area: { label: string; lat: number; lng: number }
  business: BusinessType
  sites: ScoredSite[]
  generatedAt: string
}

export const BUSINESS_OPTIONS: {
  value: BusinessType
  label: string
  icon: string
  description: string
}[] = [
  // Hero vertical first (DECISIONS.md D-011)
  { value: 'qsr', label: 'QSR & Takeaway', icon: '🍔', description: 'Drive-through & roadside food' },
  { value: 'cafe', label: 'Café', icon: '☕', description: 'Coffee shop or café' },
  { value: 'restaurant', label: 'Restaurant', icon: '🍽️', description: 'Sit-down dining' },
  { value: 'fuel', label: 'Fuel Station', icon: '⛽', description: 'Petrol/diesel with convenience store' },
]

export const DEFAULT_BUSINESS: BusinessType = 'qsr'

/** Maps a vertical to the competitor POI category on the map layer */
export const COMPETITOR_CATEGORY: Record<BusinessType, string> = {
  qsr: 'fast_food',
  cafe: 'cafe',
  restaurant: 'restaurant',
  fuel: 'fuel',
}

export function scoreColor(score: number): string {
  if (score >= 80) return '#34d399' // emerald-400
  if (score >= 60) return '#fbbf24' // amber-400
  return '#f87171' // red-400
}

export function scoreLabel(score: number): string {
  if (score >= 80) return 'Excellent'
  if (score >= 60) return 'Good'
  if (score >= 40) return 'Fair'
  return 'Poor'
}

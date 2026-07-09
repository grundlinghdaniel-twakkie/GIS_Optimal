// Core domain types. ScoredSite is the contract between the web app and the
// scoring backend: `GET /api/sites` (Milestone 2, docs/SPEC.md) must return
// this exact shape. The client mock in scoring.ts implements it today.

export type BusinessType = 'takeaway' | 'cafe' | 'restaurant' | 'fuel' | 'ev'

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

/** Precomputed spatial-statistics outputs for the analysis cell containing
 * the site (DECISIONS.md D-013). Absent outside the analytics grid. */
export interface SiteModel {
  /** 0–100: SVM (RBF) calibrated probability the cell suits this vertical */
  suitability: number
  /** Getis-Ord Gi* z-score of existing-competitor clustering */
  hotspotZ: number
  /** hot-99|hot-95|hot-90|not-significant|cold-90|cold-95|cold-99 */
  hotspotClass: string
}

/** An on-market commercial listing behind a candidate site (D-017). */
export interface SiteListing {
  address: string
  suburb?: string
  propertyType?: string
  rentPa?: number
  areaSqm?: number
  url?: string
  /** 'sample' = demo seed data; 'domain' = live feed */
  source: string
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
  model?: SiteModel
  listing?: SiteListing
}

export interface AnalysisResult {
  /** Echo of the analysed area */
  area: { label: string; lat: number; lng: number }
  business: BusinessType
  sites: ScoredSite[]
  generatedAt: string
}

export interface BusinessOption {
  value: BusinessType
  label: string
  icon: string
  description: string
  /** D-016: 'core' = the Fuel & EV product (free preview + $399 report);
   * 'consult' = painted door — professional consultancy engagement only */
  tier: 'core' | 'consult'
}

export const BUSINESS_OPTIONS: BusinessOption[] = [
  // The product (DECISIONS.md D-016): fuel & EV site selection, done deeply
  { value: 'ev', label: 'EV Charging', icon: '⚡', description: 'Charging hubs, corridor & gap analysis', tier: 'core' },
  { value: 'fuel', label: 'Fuel Station', icon: '⛽', description: 'Petrol/diesel with convenience store', tier: 'core' },
  // Painted doors — other verticals via consultancy (D-016)
  { value: 'takeaway', label: 'Takeaway', icon: '🍔', description: 'Drive-through & roadside food', tier: 'consult' },
  { value: 'cafe', label: 'Café', icon: '☕', description: 'Coffee shop or café', tier: 'consult' },
  { value: 'restaurant', label: 'Restaurant', icon: '🍽️', description: 'Sit-down dining', tier: 'consult' },
]

export const DEFAULT_BUSINESS: BusinessType = 'ev'

/** Maps a vertical to the competitor POI category on the map layer */
export const COMPETITOR_CATEGORY: Record<BusinessType, string> = {
  takeaway: 'fast_food',
  cafe: 'cafe',
  restaurant: 'restaurant',
  fuel: 'fuel',
  ev: 'charging_station',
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

// Core domain types. ScoredSite is the contract between the web app and the
// scoring backend: `GET /api/sites` (Milestone 2, docs/SPEC.md) must return
// this exact shape. The client mock in scoring.ts implements it today.

export type BusinessType = 'fuel' | 'bakery' | 'cafe'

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
  { value: 'fuel', label: 'Fuel Station', icon: '⛽', description: 'Petrol/diesel with convenience store' },
  { value: 'bakery', label: 'Bakery', icon: '🥐', description: 'Artisan or franchise bakery' },
  { value: 'cafe', label: 'Café', icon: '☕', description: 'Coffee shop or café' },
]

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

// Data-provider seam (DECISIONS.md D-006): try the live scoring API, fall
// back to the deterministic offline mock. Consumers get the same
// AnalysisResult either way, plus a state flag for the "sample data" badge.

import { API_BASE, API_PATHS, API_TIMEOUT_MS } from './constants'
import { analyzeArea } from './scoring'
import type { AnalysisResult, BusinessType } from './sites'

export type DataState = 'live' | 'sample'

export interface ProvidedAnalysis {
  result: AnalysisResult
  state: DataState
}

// Coalesce identical in-flight requests: React StrictMode double-fires
// effects in dev, and users double-click — one network call serves both.
const inflight = new Map<string, Promise<ProvidedAnalysis>>()

export function fetchAnalysis(
  lat: number,
  lng: number,
  business: BusinessType,
  label: string,
): Promise<ProvidedAnalysis> {
  const key = [lat, lng, business, label].join('|')
  const existing = inflight.get(key)
  if (existing) return existing
  const request = doFetch(lat, lng, business, label).finally(() => {
    inflight.delete(key)
  })
  inflight.set(key, request)
  return request
}

async function doFetch(
  lat: number,
  lng: number,
  business: BusinessType,
  label: string,
): Promise<ProvidedAnalysis> {
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      business,
      label,
    })
    const res = await fetch(`${API_BASE}${API_PATHS.sites}?${params}`, {
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    })
    if (!res.ok) throw new Error(`api ${res.status}`)
    const result = (await res.json()) as AnalysisResult
    // Empty = outside data coverage; the mock gives a better demo than a
    // blank map (D-006)
    if (result.sites.length === 0) throw new Error('no coverage')
    console.debug('[provider] live', result.sites.length, result.sites[0]?.name)
    return { result, state: 'live' }
  } catch (err) {
    console.debug('[provider] fallback to mock:', String(err))
    return { result: analyzeArea(lat, lng, business, label), state: 'sample' }
  }
}

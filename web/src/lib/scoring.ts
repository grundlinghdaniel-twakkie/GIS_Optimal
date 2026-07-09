// MOCK scoring engine — deterministic stand-in for `GET /api/sites`.
// Same input/output contract as the real endpoint (see docs/SPEC.md,
// Milestone 2). When the PostGIS-backed API ships, analyzeArea becomes a
// fetch call and nothing else in the app changes.

import type { AnalysisResult, BusinessType, ScoredSite, SiteCriteria, SiteListing, SiteModel } from './sites'

// Mulberry32 — tiny seedable PRNG so the same suburb always yields the same
// sites (feels like real data, survives re-renders and revisits).
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFrom(lat: number, lng: number, business: BusinessType): number {
  const s = `${lat.toFixed(3)}|${lng.toFixed(3)}|${business}`
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

// Composite weights per business type — mirrors the server registry
// (handlers/src/scoring/verticals.ts); powers the offline mock AND seeds the
// live "scoring priorities" sliders on /analyze (D-019).
export const VERTICAL_WEIGHTS: Record<BusinessType, SiteCriteria> = {
  takeaway: { traffic: 0.35, population: 0.25, competition: 0.25, accessibility: 0.15 },
  cafe: { traffic: 0.1, population: 0.45, competition: 0.3, accessibility: 0.15 },
  restaurant: { traffic: 0.15, population: 0.4, competition: 0.3, accessibility: 0.15 },
  fuel: { traffic: 0.45, population: 0.15, competition: 0.25, accessibility: 0.15 },
  ev: { traffic: 0.4, population: 0.15, competition: 0.35, accessibility: 0.1 },
}

export type CriterionKey = keyof SiteCriteria

export const CRITERION_KEYS: CriterionKey[] = ['traffic', 'population', 'competition', 'accessibility']

/** Zero out disabled criteria and renormalise the rest to sum to 1, so the
 * composite (and the slider percentages) always describe 100% of the score.
 * Criteria are excluded when their map layer is hidden — the model follows
 * the layer list (owner-directed coupling, 2026-07-09). */
export function normaliseWeights(
  w: SiteCriteria,
  enabled: Record<CriterionKey, boolean>,
): SiteCriteria {
  const masked: SiteCriteria = {
    traffic: enabled.traffic ? w.traffic : 0,
    population: enabled.population ? w.population : 0,
    competition: enabled.competition ? w.competition : 0,
    accessibility: enabled.accessibility ? w.accessibility : 0,
  }
  const total = masked.traffic + masked.population + masked.competition + masked.accessibility
  if (total <= 0) return masked
  return {
    traffic: masked.traffic / total,
    population: masked.population / total,
    competition: masked.competition / total,
    accessibility: masked.accessibility / total,
  }
}

function composite(c: SiteCriteria, business: BusinessType): number {
  const w = VERTICAL_WEIGHTS[business]
  return Math.round(
    c.traffic * w.traffic +
      c.population * w.population +
      c.competition * w.competition +
      c.accessibility * w.accessibility,
  )
}

export function analyzeArea(
  lat: number,
  lng: number,
  business: BusinessType,
  label: string,
): AnalysisResult {
  const rand = mulberry32(seedFrom(lat, lng, business))
  const count = 9 + Math.floor(rand() * 5) // 9–13 candidate sites

  const sites: ScoredSite[] = []
  for (let i = 0; i < count; i++) {
    // Scatter within ~3.5km, biased toward the centre
    const bearing = rand() * Math.PI * 2
    const distKm = 0.4 + Math.pow(rand(), 0.7) * 3.1
    const dLat = (distKm / 111.32) * Math.cos(bearing)
    const dLng = (distKm / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(bearing)

    // Per-site quality factor correlates the criteria — real sites are
    // coherently good or bad, and every area surfaces a few strong ones.
    const quality = 25 + rand() * 70
    const jitter = () => Math.max(8, Math.min(98, Math.round(quality + (rand() - 0.5) * 36)))
    const criteria: SiteCriteria = {
      traffic: jitter(),
      population: jitter(),
      competition: jitter(),
      accessibility: jitter(),
    }

    // Plausible spatial-analytics block (mirrors the live API's D-013 model
    // fields): suitability tracks overall quality; the Gi* z-score tracks
    // competitor clustering (low competition score = busy cluster = hot).
    const hotspotZ = Math.round(((55 - criteria.competition) / 11 + (rand() - 0.5)) * 100) / 100
    const az = Math.abs(hotspotZ)
    const conf = az >= 2.576 ? '99' : az >= 1.96 ? '95' : az >= 1.645 ? '90' : null
    const model: SiteModel = {
      suitability: Math.max(5, Math.min(97, Math.round(quality + (rand() - 0.5) * 20))),
      hotspotZ,
      hotspotClass: conf ? `${hotspotZ > 0 ? 'hot' : 'cold'}-${conf}` : 'not-significant',
    }

    const compass = COMPASS[Math.round(((bearing * 180) / Math.PI) / 45) % 8]
    sites.push({
      id: `site-${i + 1}`,
      lat: lat + dLat,
      lng: lng + dLng,
      name: `Site ${String.fromCharCode(65 + i)} · ${distKm.toFixed(1)}km ${compass}`,
      score: composite(criteria, business),
      criteria,
      detail: {
        aadt: Math.round((criteria.traffic / 100) * 42000 + 1800),
        population1km: Math.round((criteria.population / 100) * 16500 + 900),
        competitorsWithin500m: Math.max(0, Math.round((1 - criteria.competition / 100) * 5)),
      },
      model,
    })
  }

  sites.sort((a, b) => b.score - a.score)

  // Mirror the live API's listings-as-candidates behaviour (D-017): a couple
  // of the shortlisted sites are flagged as on-market sample listings so the
  // offline demo exercises the same UI.
  const listingTypes = ['development land', 'retail/showroom', 'service station']
  sites.slice(1, 3).forEach((site, i) => {
    const listing: SiteListing = {
      address: `${120 + Math.round(rand() * 800)} ${['Station Rd', 'Main St', 'Enterprise Dr'][i % 3]}`,
      suburb: label,
      propertyType: listingTypes[Math.floor(rand() * listingTypes.length)],
      listingType: rand() > 0.5 ? 'sale' : 'lease',
      areaSqm: 900 + Math.round(rand() * 3000),
      source: 'sample',
    }
    site.listing = listing
    site.name = `${listing.address}, ${label}`
  })

  return { area: { label, lat, lng }, business, sites, generatedAt: new Date().toISOString() }
}

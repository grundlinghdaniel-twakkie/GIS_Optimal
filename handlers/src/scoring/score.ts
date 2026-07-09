import {
  BusinessType,
  CriteriaWeights,
  NORMS,
  VERTICALS,
} from "./verticals";

/** Pure scoring maths — mirrors the response contract of web/src/lib/sites.ts */

export interface SiteCriteria {
  traffic: number;
  population: number;
  competition: number;
  accessibility: number;
}

/** Precomputed spatial-statistics outputs for the analysis cell containing
 * the site (D-013). Absent when the site falls outside the analytics grid. */
export interface SiteModel {
  /** 0–100: SVM (RBF) calibrated probability the cell suits this vertical */
  suitability: number;
  /** Getis-Ord Gi* z-score of existing-competitor clustering */
  hotspotZ: number;
  /** hot-99|hot-95|hot-90|not-significant|cold-90|cold-95|cold-99 */
  hotspotClass: string;
}

/** An on-market commercial listing behind a candidate site (D-017/D-019). */
export interface SiteListing {
  address: string;
  suburb?: string;
  propertyType?: string;
  /** sale | lease | rent — advertised on the site popup */
  listingType?: string;
  rentPa?: number;
  areaSqm?: number;
  url?: string;
  /** 'sample' = demo seed data; 'domain' = live feed */
  source: string;
}

export interface ScoredSite {
  id: string;
  lng: number;
  lat: number;
  name: string;
  score: number;
  criteria: SiteCriteria;
  detail: {
    aadt: number;
    population1km: number;
    competitorsWithin500m: number;
  };
  model?: SiteModel;
  listing?: SiteListing;
}

export interface AnalysisResult {
  area: { label: string; lat: number; lng: number };
  business: BusinessType;
  sites: ScoredSite[];
  generatedAt: string;
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

export function criteriaFromMetrics(m: {
  aadt: number;
  population1km: number;
  competitors500m: number;
  roads400m: number;
}): SiteCriteria {
  return {
    traffic: clamp((100 * Math.log1p(m.aadt)) / Math.log1p(NORMS.aadtCap)),
    population: clamp((100 * m.population1km) / NORMS.population1kmCap),
    competition: clamp(100 - m.competitors500m * NORMS.competitorPenalty),
    accessibility: clamp(m.roads400m * NORMS.accessibilityPerRoad),
  };
}

export function composite(c: SiteCriteria, w: CriteriaWeights): number {
  return clamp(
    c.traffic * w.traffic +
      c.population * w.population +
      c.competition * w.competition +
      c.accessibility * w.accessibility
  );
}

export function scoreSite(
  business: BusinessType,
  c: SiteCriteria
): { score: number } {
  return { score: composite(c, VERTICALS[business]) };
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

export function siteName(
  index: number,
  distM: number,
  bearingDeg: number,
  roadDescription: string | null
): string {
  const letter = String.fromCharCode(65 + index);
  const compass = COMPASS[Math.round(((bearingDeg % 360) + 360) % 360 / 45) % 8];
  const road = roadDescription
    ? titleCase(roadDescription.split("|").pop() ?? "")
    : null;
  const where = `${(distM / 1000).toFixed(1)}km ${compass}`;
  return road ? `${road} · ${where}` : `Site ${letter} · ${where}`;
}

export function bearingDeg(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): number {
  const dLng = ((toLng - fromLng) * Math.PI) / 180;
  const lat1 = (fromLat * Math.PI) / 180;
  const lat2 = (toLat * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

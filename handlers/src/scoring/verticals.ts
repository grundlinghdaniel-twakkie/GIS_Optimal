/**
 * Business-vertical registry (DECISIONS.md D-010/D-011/D-012): adding a
 * vertical is data here. Weights drive real SQL scoring; the web app keeps an
 * equivalent table for its offline mock (web/src/lib/scoring.ts) — the
 * contract between them is the response shape, not the numbers.
 */

export type BusinessType = "takeaway" | "cafe" | "restaurant" | "fuel" | "ev";

export interface CriteriaWeights {
  traffic: number;
  population: number;
  competition: number;
  accessibility: number;
}

export const VERTICALS: Record<BusinessType, CriteriaWeights> = {
  // Hero self-serve vertical: drive-through/roadside food — traffic dominates
  takeaway: { traffic: 0.35, population: 0.25, competition: 0.25, accessibility: 0.15 },
  // Cafés live on local density/income; traffic weighted honestly low
  cafe: { traffic: 0.1, population: 0.45, competition: 0.3, accessibility: 0.15 },
  restaurant: { traffic: 0.15, population: 0.4, competition: 0.3, accessibility: 0.15 },
  // Specialist verticals (premium tier, D-012). AADT is the fuel metric.
  fuel: { traffic: 0.45, population: 0.15, competition: 0.25, accessibility: 0.15 },
  // EV charging is corridor + gap analysis: traffic to capture, few existing
  // chargers nearby to justify the build
  ev: { traffic: 0.4, population: 0.15, competition: 0.35, accessibility: 0.1 },
};

export function isBusinessType(v: string): v is BusinessType {
  return v in VERTICALS;
}

/** OSM POI category counted as competition, per vertical (etl POI_CATEGORIES) */
export const COMPETITOR_CATEGORY: Record<BusinessType, string> = {
  takeaway: "fast_food",
  cafe: "cafe",
  restaurant: "restaurant",
  fuel: "fuel",
  ev: "charging_station",
};

/** Normalisation caps for 0-100 criteria scores */
export const NORMS = {
  /** AADT above which traffic scores 100 (log scale) */
  aadtCap: 60_000,
  /** residents within 1km scoring 100 */
  population1kmCap: 15_000,
  /** score penalty per competitor within 500m */
  competitorPenalty: 18,
  /** points per distinct road section within 400m */
  accessibilityPerRoad: 25,
} as const;

/** Search geometry constants (metres) */
export const SEARCH = {
  // TMR counts state-declared roads only — a wider net keeps CBD searches
  // (few declared corridors nearby) returning a useful shortlist
  defaultRadiusKm: 5,
  maxRadiusKm: 10,
  candidateSpacingM: 800,
  maxCandidates: 12,
  populationRadiusM: 1_000,
  competitionRadiusM: 500,
  accessibilityRadiusM: 400,
  // Listings-as-candidates (D-017): on-market sites lead the shortlist
  maxListingCandidates: 6,
  /** Nearest counted road that can stand in for a listing's traffic figure */
  listingTrafficRadiusM: 1_200,
} as const;

/**
 * Vector-tile layer registry (DECISIONS.md D-004): adding a layer is data
 * here, not a new route. Table/column values are trusted constants that are
 * interpolated into SQL — never user input (the route only accepts layer ids
 * that exist in this registry).
 */

export interface TileLayer {
  /** MVT layer name and URL path segment */
  id: string;
  table: string;
  geomColumn: string;
  /** Columns included as MVT feature properties */
  attributes: readonly string[];
  minZoom: number;
  maxZoom: number;
}

const LAYERS = {
  population: {
    id: "population",
    table: "cartolith.population_areas",
    geomColumn: "geom",
    attributes: ["area_code", "area_name", "population", "median_income"],
    minZoom: 3,
    maxZoom: 15,
  },
  pois: {
    id: "pois",
    table: "cartolith.pois",
    geomColumn: "geom",
    attributes: ["category", "name", "brand"],
    minZoom: 9,
    maxZoom: 15,
  },
  traffic: {
    id: "traffic",
    table: "cartolith.traffic_counts",
    geomColumn: "geom",
    attributes: ["aadt", "description"],
    minZoom: 10,
    maxZoom: 15,
  },
  // Spatial analytics grid (D-013/D-015): Gi* hotspot z-scores, SVM
  // suitability and the opportunity surface (suitable-but-unserved) per hex
  // cell per vertical. One layer, five verticals — the client filters on
  // the `business` property (same pattern as pois.category).
  analytics: {
    id: "analytics",
    table: "cartolith.analytics_cells",
    geomColumn: "geom",
    attributes: [
      "business",
      "gi_z",
      "gi_p",
      "hotspot_class",
      "suitability",
      "competitor_count",
      "opportunity",
      // OLS demand gap: predicted − actual log1p(competitors) — regression surface
      "ols_gap",
      // shown in the click-to-inspect cell popup (D-019)
      "aadt_mean",
      "population",
    ],
    minZoom: 6,
    maxZoom: 15,
  },
} as const satisfies Record<string, TileLayer>;

export type TileLayerId = keyof typeof LAYERS;

export function getLayer(id: string): TileLayer | undefined {
  return (LAYERS as Record<string, TileLayer>)[id];
}

export const TILE_LAYER_IDS = Object.keys(LAYERS) as TileLayerId[];

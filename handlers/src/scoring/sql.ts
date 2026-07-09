import { SEARCH } from "./verticals";

/**
 * Pure SQL builders for site scoring (D-009: no IO here).
 * Table names are trusted constants; user values are parameterised.
 */

/**
 * Candidate sites = highest-AADT road points within the search radius,
 * greedily deduplicated so no two candidates sit within candidateSpacingM.
 * Params: $1 lng, $2 lat, $3 radius_m
 */
export const CANDIDATES_SQL = `
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS g
  ),
  nearby AS (
    SELECT t.id, t.aadt, t.description, t.geom,
           ST_Distance(t.geom::geography, origin.g) AS dist_m
    FROM cartolith.traffic_counts t, origin
    WHERE ST_DWithin(t.geom::geography, origin.g, $3)
      -- Water mask (ABS MB 2021): road points on bridges are not sites —
      -- never advertise a candidate mid-river.
      AND NOT EXISTS (
        SELECT 1 FROM cartolith.water_areas w
        WHERE ST_Intersects(w.geom, t.geom)
      )
    ORDER BY t.aadt DESC
    LIMIT 400
  ),
  spaced AS (
    SELECT n.*,
           ROW_NUMBER() OVER (ORDER BY n.aadt DESC) AS rank
    FROM nearby n
  )
  SELECT s.id, s.aadt, s.description,
         ST_X(s.geom) AS lng, ST_Y(s.geom) AS lat, s.dist_m
  FROM spaced s
  WHERE NOT EXISTS (
    SELECT 1 FROM spaced better
    WHERE better.rank < s.rank
      AND ST_DWithin(better.geom::geography, s.geom::geography,
                     ${SEARCH.candidateSpacingM})
  )
  ORDER BY s.aadt DESC
  LIMIT ${SEARCH.maxCandidates}
`;

/**
 * On-market candidates (D-017): active commercial listings within the search
 * radius become first-class scoreable sites — an optimal location you can
 * actually acquire. Traffic comes from the nearest counted road point within
 * listingTrafficRadiusM (0 when none — the score reflects that honestly).
 * Params: $1 lng, $2 lat, $3 radius_m
 */
export const LISTING_CANDIDATES_SQL = `
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS g
  )
  SELECT l.id, l.address, l.suburb, l.property_type, l.listing_type,
         l.rent_pa, l.area_sqm, l.url, l.source,
         ST_X(l.geom) AS lng, ST_Y(l.geom) AS lat,
         ST_Distance(l.geom::geography, origin.g) AS dist_m,
         COALESCE(t.aadt, 0) AS aadt, t.description
  FROM cartolith.lease_listings l
  CROSS JOIN origin
  LEFT JOIN LATERAL (
    SELECT tc.aadt, tc.description
    FROM cartolith.traffic_counts tc
    WHERE ST_DWithin(tc.geom::geography, l.geom::geography,
                     ${SEARCH.listingTrafficRadiusM})
    ORDER BY tc.geom <-> l.geom
    LIMIT 1
  ) t ON true
  WHERE l.geom IS NOT NULL AND l.status = 'active'
    AND ST_DWithin(l.geom::geography, origin.g, $3)
    -- Water mask: a listing geocoded into a river is a bad geocode, not a site
    AND NOT EXISTS (
      SELECT 1 FROM cartolith.water_areas w
      WHERE ST_Intersects(w.geom, l.geom)
    )
  ORDER BY dist_m
  LIMIT ${SEARCH.maxListingCandidates}
`;

/**
 * Score inputs for one candidate point.
 * population_1km: density-weighted residents within populationRadiusM,
 * apportioned by each SA2's intersection with the catchment circle.
 * model: precomputed spatial-analytics outputs (D-013) for the hex cell
 * containing the site — Getis-Ord Gi* hotspot stats on existing-competitor
 * clustering and the SVM suitability probability. LEFT-joined: sites outside
 * the analytics grid score fine without model fields.
 * Params: $1 lng, $2 lat, $3 competitor_category, $4 business
 */
export const SITE_METRICS_SQL = `
  WITH site AS (
    SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326) AS pt,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS g
  ),
  catchment AS (
    SELECT ST_Buffer(site.g, ${SEARCH.populationRadiusM})::geometry AS circle
    FROM site
  ),
  pop AS (
    SELECT COALESCE(SUM(
      p.population
      * ST_Area(ST_Intersection(p.geom, c.circle)::geography)
      / NULLIF(ST_Area(p.geom::geography), 0)
    ), 0)::int AS population_1km
    FROM cartolith.population_areas p, catchment c
    WHERE ST_Intersects(p.geom, c.circle)
  ),
  competitors AS (
    SELECT COUNT(*)::int AS n
    FROM cartolith.pois poi, site
    WHERE poi.category = $3
      AND ST_DWithin(poi.geom::geography, site.g, ${SEARCH.competitionRadiusM})
  ),
  roads AS (
    SELECT COUNT(DISTINCT split_part(t.site_id, '_', 1))::int AS n
    FROM cartolith.traffic_counts t, site
    WHERE ST_DWithin(t.geom::geography, site.g, ${SEARCH.accessibilityRadiusM})
  ),
  model AS (
    SELECT a.gi_z, a.hotspot_class, a.suitability
    FROM cartolith.analytics_cells a, site
    WHERE a.business = $4 AND ST_Contains(a.geom, site.pt)
    LIMIT 1
  )
  SELECT pop.population_1km, competitors.n AS competitors_500m, roads.n AS roads_400m,
         model.gi_z, model.hotspot_class, model.suitability
  FROM pop, competitors, roads LEFT JOIN model ON true
`;

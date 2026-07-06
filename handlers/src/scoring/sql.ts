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
 * Score inputs for one candidate point.
 * population_1km: density-weighted residents within populationRadiusM,
 * apportioned by each SA2's intersection with the catchment circle.
 * Params: $1 lng, $2 lat, $3 competitor_category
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
  )
  SELECT pop.population_1km, competitors.n AS competitors_500m, roads.n AS roads_400m
  FROM pop, competitors, roads
`;

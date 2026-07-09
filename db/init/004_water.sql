-- Water mask: ABS Mesh Block 2021 polygons categorised 'Water' (rivers,
-- lakes, estuaries, offshore). Populated by etl/scripts/load_abs_water.py,
-- which also executes this file itself (idempotent DDL) so the table exists
-- on live DBs where the Docker init hook has already run.
--
-- Purpose: candidate sites are sampled from high-AADT road points, and roads
-- cross rivers on bridges — a "site" must never be advertised mid-river.
-- The scoring SQL excludes candidates that intersect these polygons.

CREATE TABLE IF NOT EXISTS cartolith.water_areas (
    mb_code    TEXT PRIMARY KEY,          -- MB_CODE_2021
    source     TEXT NOT NULL,             -- 'abs_mb_2021'
    state_name TEXT NOT NULL,
    geom       geometry(MultiPolygon, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS water_areas_geom_idx
    ON cartolith.water_areas USING GIST (geom);

-- Runs automatically on first `docker compose up` (fresh volume only).
CREATE EXTENSION IF NOT EXISTS postgis;

-- Starter schema for the "best business location" app.
-- Everything spatial uses SRID 4326 (WGS84 lon/lat). Reproject for
-- distance/area maths (e.g. ST_Transform to a local projected CRS) in queries.

CREATE SCHEMA IF NOT EXISTS cartolith;

-- Available commercial lease listings (populated by etl/)
CREATE TABLE IF NOT EXISTS cartolith.lease_listings (
    id           BIGSERIAL PRIMARY KEY,
    source       TEXT NOT NULL,             -- where the listing came from
    source_id    TEXT,                      -- id in the source system
    address      TEXT,
    suburb       TEXT,
    state        TEXT,
    postcode     TEXT,
    rent_pa      NUMERIC,                   -- $/year if known
    area_sqm     NUMERIC,
    property_type TEXT,                     -- retail / office / industrial
    listed_at    DATE,
    geom         geometry(Point, 4326),
    raw          JSONB,                     -- full source record for debugging
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source, source_id)
);
CREATE INDEX IF NOT EXISTS lease_listings_geom_idx
    ON cartolith.lease_listings USING GIST (geom);

-- Traffic counts (points or road segments, populated by etl/)
CREATE TABLE IF NOT EXISTS cartolith.traffic_counts (
    id           BIGSERIAL PRIMARY KEY,
    source       TEXT NOT NULL,
    site_id      TEXT,
    description  TEXT,
    aadt         INTEGER,                   -- annual average daily traffic
    year         INTEGER,
    geom         geometry(Geometry, 4326),  -- Point or LineString
    raw          JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source, site_id, year)
);
CREATE INDEX IF NOT EXISTS traffic_counts_geom_idx
    ON cartolith.traffic_counts USING GIST (geom);

-- Population / demographics by statistical area (e.g. ABS SA1/SA2)
CREATE TABLE IF NOT EXISTS cartolith.population_areas (
    id           BIGSERIAL PRIMARY KEY,
    source       TEXT NOT NULL,             -- e.g. 'abs_census_2021'
    area_code    TEXT NOT NULL,             -- e.g. SA2 code
    area_name    TEXT,
    population   INTEGER,
    median_income NUMERIC,
    attrs        JSONB,                     -- any extra demographic columns
    geom         geometry(MultiPolygon, 4326),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source, area_code)
);
CREATE INDEX IF NOT EXISTS population_areas_geom_idx
    ON cartolith.population_areas USING GIST (geom);

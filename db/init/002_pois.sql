-- Competitor / anchor points of interest (populated by etl/load_osm_pois.py).
-- One table for all POI categories; category is the vertical-facing key
-- (fast_food, cafe, restaurant, fuel — see etl/config.py POI_CATEGORIES).

CREATE TABLE IF NOT EXISTS cartolith.pois (
    id           BIGSERIAL PRIMARY KEY,
    source       TEXT NOT NULL,             -- e.g. 'osm'
    source_id    TEXT NOT NULL,             -- e.g. 'node/123', 'way/456'
    category     TEXT NOT NULL,             -- fast_food | cafe | restaurant | fuel
    name         TEXT,
    brand        TEXT,
    geom         geometry(Point, 4326) NOT NULL,
    raw          JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source, source_id)
);
CREATE INDEX IF NOT EXISTS pois_geom_idx ON cartolith.pois USING GIST (geom);
CREATE INDEX IF NOT EXISTS pois_category_idx ON cartolith.pois (category);

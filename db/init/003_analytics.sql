-- Spatial analytics engine (DECISIONS.md D-013).
-- Populated by etl/scripts/compute_analytics.py, which also executes this
-- file itself (idempotent DDL) so the tables exist on live DBs where the
-- Docker init hook has already run. Fresh volumes get it via the init dir.

-- Analysis grid: ~1km hexagon cells covering the road-network + POI
-- footprint (cells only exist where source data exists — the analysis field
-- is the state-declared road network and commercial activity, stated
-- honestly in report copy). Features are aggregated per cell in SQL.
CREATE TABLE IF NOT EXISTS cartolith.grid_cells (
    cell_id            TEXT PRIMARY KEY,          -- "{i}_{j}" from ST_HexagonGrid
    geom               geometry(Polygon, 4326) NOT NULL,
    centroid           geometry(Point, 4326) NOT NULL,
    -- features (inputs to Gi*, Pearson, SVM)
    aadt_mean          REAL NOT NULL DEFAULT 0,
    aadt_max           REAL NOT NULL DEFAULT 0,
    road_sections      INTEGER NOT NULL DEFAULT 0, -- distinct TMR sections
    population         REAL NOT NULL DEFAULT 0,    -- density-apportioned residents
    median_income      REAL,                       -- $/wk personal, SA2 of centroid
    n_fast_food        INTEGER NOT NULL DEFAULT 0,
    n_cafe             INTEGER NOT NULL DEFAULT 0,
    n_restaurant       INTEGER NOT NULL DEFAULT 0,
    n_fuel             INTEGER NOT NULL DEFAULT 0,
    n_charging_station INTEGER NOT NULL DEFAULT 0,
    computed_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS grid_cells_geom_idx
    ON cartolith.grid_cells USING GIST (geom);
CREATE INDEX IF NOT EXISTS grid_cells_centroid_idx
    ON cartolith.grid_cells USING GIST (centroid);

-- Per-cell, per-vertical model outputs. Rebuilt whole on every analytics run
-- (derived data — full refresh sidesteps the stale-row problem).
CREATE TABLE IF NOT EXISTS cartolith.grid_analytics (
    cell_id       TEXT NOT NULL
                  REFERENCES cartolith.grid_cells (cell_id) ON DELETE CASCADE,
    business      TEXT NOT NULL,                  -- takeaway|cafe|restaurant|fuel|ev
    -- Getis-Ord Gi* on existing-competitor counts (hot = clustered market,
    -- cold = gap). z-score, two-tailed p, ArcGIS-style confidence class.
    gi_z          REAL NOT NULL,
    gi_p          REAL NOT NULL,
    hotspot_class TEXT NOT NULL,                  -- hot-99…cold-99|not-significant
    -- SVM (RBF) suitability: calibrated P(vertical presence | features), 0–1
    suitability   REAL NOT NULL,
    -- OLS demand gap: predicted − actual log1p(competitor count) from the
    -- per-vertical regression. Positive = fundamentals (traffic, population,
    -- income, complementary POIs) predict more sites than exist — the
    -- regression's "underserved" signal, painted as the Demand gap surface.
    ols_gap       REAL NOT NULL DEFAULT 0,
    computed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (cell_id, business)
);
CREATE INDEX IF NOT EXISTS grid_analytics_business_idx
    ON cartolith.grid_analytics (business);
-- Idempotent upgrade for DBs created before the regression surface
ALTER TABLE cartolith.grid_analytics
    ADD COLUMN IF NOT EXISTS ols_gap REAL NOT NULL DEFAULT 0;

-- Model runs & global statistics: SVM cross-validation metrics, per-feature
-- Pearson r against the target, and the all-cells correlation matrix.
-- Consumed by the comprehensive report (M3) and the methodology page.
CREATE TABLE IF NOT EXISTS cartolith.analytics_models (
    business    TEXT NOT NULL,                    -- vertical, or '_all'
    kind        TEXT NOT NULL,                    -- svm|hotspot|correlation
    payload     JSONB NOT NULL,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (business, kind)
);

-- Tile-friendly join of outputs + geometry + raw features (the MVT layer
-- registry serves this view; GIST index on grid_cells.geom does the work).
-- competitor_count: the business's own POI category count in the cell
-- (mirrors handlers COMPETITOR_CATEGORY / etl VERTICAL_CATEGORY).
-- opportunity (D-015, the flagship map surface): SVM suitability discounted
-- by existing same-category presence — "modelled suitable, currently
-- unserved". opportunity = suitability / (1 + competitor_count).
CREATE OR REPLACE VIEW cartolith.analytics_cells AS
SELECT ga.cell_id, ga.business, ga.gi_z, ga.gi_p, ga.hotspot_class,
       ga.suitability, c.geom, c.aadt_mean, c.population,
       CASE ga.business
           WHEN 'takeaway'   THEN c.n_fast_food
           WHEN 'cafe'       THEN c.n_cafe
           WHEN 'restaurant' THEN c.n_restaurant
           WHEN 'fuel'       THEN c.n_fuel
           WHEN 'ev'         THEN c.n_charging_station
           ELSE 0
       END AS competitor_count,
       (ga.suitability / (1 + CASE ga.business
           WHEN 'takeaway'   THEN c.n_fast_food
           WHEN 'cafe'       THEN c.n_cafe
           WHEN 'restaurant' THEN c.n_restaurant
           WHEN 'fuel'       THEN c.n_fuel
           WHEN 'ev'         THEN c.n_charging_station
           ELSE 0
       END))::real AS opportunity,
       ga.ols_gap
FROM cartolith.grid_analytics ga
JOIN cartolith.grid_cells c USING (cell_id);

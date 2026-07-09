-- Fuel & EV focus (DECISIONS.md D-016/D-017/D-018). Idempotent ALTERs so it
-- applies to live DBs (compute_analytics.py executes this file) as well as
-- fresh volumes (init dir runs after 001–003).

-- EV charger depth (D-018): DC fast charging and AC destination posts are
-- different markets. Derived from the OSM tags already stored in pois.raw
-- by etl/scripts/enrich_ev_chargers.py — no refetch needed.
ALTER TABLE cartolith.pois ADD COLUMN IF NOT EXISTS subcategory TEXT;
CREATE INDEX IF NOT EXISTS pois_subcategory_idx ON cartolith.pois (subcategory);

-- Commercial listings become scoreable candidate sites (D-017).
ALTER TABLE cartolith.lease_listings ADD COLUMN IF NOT EXISTS url TEXT;
ALTER TABLE cartolith.lease_listings
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
-- sale | lease | rent — advertised on the site popup (D-019)
ALTER TABLE cartolith.lease_listings ADD COLUMN IF NOT EXISTS listing_type TEXT;

-- DC-fast charger count per analysis cell (feature for fuel/EV reporting).
ALTER TABLE cartolith.grid_cells
    ADD COLUMN IF NOT EXISTS n_dc_fast INTEGER NOT NULL DEFAULT 0;

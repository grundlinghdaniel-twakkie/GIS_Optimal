# ETL — data acquisition scripts (Python)

Scripts that fetch external GIS data and load it into the local PostGIS database
(see `docker-compose.yml` at the repo root).

## Setup

```bash
cd etl
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env   # if you haven't already; DATABASE_URL is read from repo-root .env
```

## Run

```bash
# from repo root: start the database first
docker compose up -d db

# then, inside etl/ with the venv active:
python scripts/check_db.py            # sanity check: connects and prints PostGIS version
python scripts/load_sample_data.py    # loads a few fake rows so the schema can be queried
```

## Data sources to implement (Australia-first)

Each of these should become its own script in `scripts/`, writing to the
matching table in the `cartolith` schema (created by `db/init/001_init.sql`):

| Data | Table | Suggested source |
|---|---|---|
| Population / demographics | `cartolith.population_areas` | ABS Census DataPacks (SA1/SA2 boundaries + GeoPackages, free download) |
| Traffic volumes | `cartolith.traffic_counts` | State open-data portals, e.g. QLD/NSW/VIC traffic census AADT datasets on data.gov.au |
| Commercial lease listings | `cartolith.lease_listings` | Domain API (commercial), realcommercial.com.au (no public API — check ToS before scraping), or manual CSV import to start |
| Points of interest / competitors | (add table when needed) | OpenStreetMap via Overpass API or Geofabrik extracts |

## Conventions

- All geometries stored as SRID 4326 (lon/lat). Reproject in SQL when measuring.
- Every row keeps the original source record in a `raw JSONB` column.
- Scripts must be idempotent: use `ON CONFLICT (source, source_id) DO UPDATE` style upserts.
- Config comes from environment variables (`DATABASE_URL`), loaded from the repo-root `.env` via `python-dotenv`. No credentials in code.

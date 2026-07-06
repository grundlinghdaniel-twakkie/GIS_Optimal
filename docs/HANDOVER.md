# Project Handover — Spatial Cartolith Setup (2026-07-06)

Complete documentation of project setup, current state, conventions, and the
task roadmap. For developers and AI assistants continuing work on the
business real-estate location-scoring app.

## What this project is

**Spatial Cartolith** — a GIS consultancy platform. The first product is a
**best business real-estate locator**: users view a map of available commercial
lease listings, each scored by nearby traffic volume, resident/worker
population, demographics, and competitor density. Australia-first (owner in
Brisbane / ap-southeast-2).

Similar tools exist (Esri Business Analyst, Placer.ai, SiteZeus, Buxton, CARTO)
but they're expensive. The differentiator is lightweight, Australia-focused, and
consultancy-friendly. Don't over-engineer; ship a demo-able vertical slice.

## Current state (honest)

- **Frontend & API** are untouched template code: Vite React starter + Fastify
  on AWS Lambda with email endpoints. No GIS functionality yet.
- **CDK stack** ready for deploy: S3+CloudFront+API Gateway+DynamoDB+SES, but
  **PostgreSQL is NOT integrated into CDK yet** — see below.
- **Local PostGIS** (Docker): standalone development database with starter
  schema (`cartolith.lease_listings`, `cartolith.traffic_counts`,
  `cartolith.population_areas`). Lambda has no path to this DB currently.
- **ETL scaffolding** (Python): connection helpers, sample data loader, real
  data source references. Real loaders not written yet.
- **Auth** (Clerk): referenced but not wired up. Ignore for now.
- **Missing GIS code**: scoring endpoint, map UI, spatial queries.

## How PostgreSQL fits (standalone, for now)

The local `docker-compose.yml` (PostGIS 16) is **not part of the CDK stack**
and is **not deployed to AWS yet**. It's for local development + ETL only.

```
┌─────────────────┐         ┌──────────────────┐
│  React web app  │────────→│  Lambda + Fastify│
│  (Vite, local)  │  fetch  │  (API endpoints) │
└─────────────────┘         └──────────────────┘
                                    ↓
                          [no DB connection yet]
                                    
┌─────────────────────────────────┐
│  Docker: PostgreSQL + PostGIS    │
│  (Local dev only, not in CDK)    │
│  Tables: lease_listings, etc.    │
│  Accessed by: Python ETL scripts │
└─────────────────────────────────┘
```

**To deploy:** Lambda must eventually talk to a hosted Postgres (RDS, Neon,
Supabase). See task 7 in the roadmap below.

## What was set up

1. **Renamed template identifiers** to `spatial-cartolith` / `Cartolith`:
   package.json, CDK stack, S3/CloudFront/API names, table names, etc.
2. **Local PostGIS** (Docker):
   - `docker-compose.yml`: multi-arch image `imresamu/postgis:16-3.4` (Apple
     Silicon native).
   - `db/init/001_init.sql`: starter schema, GIST indexes, SRID 4326 (WGS84).
3. **Python ETL** (`etl/`):
   - `scripts/db.py`: connection via `DATABASE_URL` from repo-root `.env`.
   - `check_db.py` + `load_sample_data.py`: sanity checks, fake Brisbane rows.
   - `requirements.txt`: psycopg, python-dotenv, stubs for geopandas/sqlalchemy.
4. **Docs**:
   - `README.md`: local dev setup + yarn commands.
   - This file: full project + task roadmap.
5. **Install fixes**:
   - Empty root `yarn.lock` (gitignored, needed for yarn 4 to recognize the
     project root).
   - Removed stale tracked `web/yarn.lock`.
   - Added `jiti` + `@typescript-eslint/eslint-plugin` devDeps.

## Verified working (2026-07-06)

- Docker: PostGIS 3.4.3 / Postgres 16.4, native arm64, schema applied.
- ETL: Python venv, loaders connect and upsert sample rows.
- Build: `yarn build:web` (clean), `yarn build:stack` (TypeScript OK; synth
  errors are expected placeholder-domain lookups).
- Deploy to AWS: stack **is ready** apart from domain + account placeholders —
  **no Postgres needed yet** (DynamoDB still in stack).

## Known issues

- **`yarn lint` broken**: eslint 10 flat-config incompatibility (inherited
  template issue). Needs config migration or version pinning before merging
  lint-dependent code.
- **No GIS features**: API and web are boilerplate. Start at task 1 below.
- **Placeholder domains**: `spatial-cartolith.example.com` in
  `infrastructure/environment.ts` — set real Route53 zone + account before
  deploying.

## Conventions

- **Yarn 4**, Node 24 (`.nvmrc`). Use `corepack yarn ...` on machines without
  `yarn` on PATH. Lockfiles gitignored; installs unpinned (owner choice).
- **Geometries**: all SRID 4326. Keep source records in `raw JSONB` for audit.
- **ETL scripts**: idempotent (upsert on source ID), read `DATABASE_URL` from
  `.env`, environment-agnostic.
- **Secrets**: `.env` only (gitignored). `.env.example` documents shape.
- **DB migrations** (local): edit `db/init/*.sql` + `docker compose down -v` to
  recreate. Add a real migration tool (dbmate, Flyway, node-pg-migrate) once
  schema stabilizes.

## Task roadmap (in order)

**Phase 1: demo with real data** (local Postgres + API endpoint)

1. **ETL: ABS population data.** Download Census 2021 GeoPackage for QLD SA2s;
   load boundaries, population, median income into `cartolith.population_areas`.
   Add geopandas to `etl/requirements.txt`. Script: `etl/scripts/load_abs_population.py`.

2. **ETL: QLD traffic data.** Use QLD Dept of Transport AADT dataset (data.qld.gov.au);
   load into `cartolith.traffic_counts`.

3. **ETL: lease listings.** No free API; start with CSV importer
   (`etl/scripts/load_listings_csv.py`). Later: Domain commercial API (check ToS).

4. **API scoring endpoint.** Add Fastify route `GET /api/listings?bbox=...`
   returning GeoJSON with score = weighted(nearest AADT, population within 1km,
   competitor count within 500m). Needs pg client in `handlers/` reading
   `DATABASE_URL`. Keep queries in SQL (ST_DWithin, KNN `<->`), not JS.

5. **Web map UI.** Add MapLibre GL JS (free) to `web/`; render listings from
   API, color by score, popup breakdown. Replace template landing page.

6. **DB migrations tooling.** Once schema churn slows, set up dbmate or similar.

**Phase 2: production deployment**

7. **Postgres in AWS.** Choose hosted provider (RDS, Neon, Supabase). Update
   `infrastructure/` to create it (or wire a managed one). Set `DATABASE_URL`
   in Lambda environment. Add RDS security group to CDK.

8. **Fix domains & account.** Replace `spatial-cartolith.example.com` with real
   domain. Verify AWS account ID in `infrastructure/environment.ts`. Set up
   Route53 zone if new.

9. **Remove or repurpose DynamoDB.** It came from the template. Keep if you
   want it for non-spatial features; otherwise delete the construct.

10. **Clerk auth (optional).** Wire up if user accounts are needed. Remove SSM
    param requirement or populate `/clerk/secretkey`.

## Dev setup for next session

```bash
# 1. Fresh clone
git clone https://github.com/garaxer/spatial-cartolith
cd spatial-cartolith

# 2. Yarn setup (lockfiles gitignored)
touch yarn.lock
corepack yarn install

# 3. Local Postgres (optional, needed for tasks 1-6)
docker compose up -d db
cp .env.example .env

# 4. Python ETL (optional)
cd etl
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/check_db.py
python scripts/load_sample_data.py

# 5. Build
cd ..
corepack yarn build:web
corepack yarn build:stack  # synth errors are placeholder-domain lookups (OK)
```

### Gotchas

- **`yarn.lock` missing on clone**: touch it first; it's gitignored.
- **`corepack yarn`**: nvm environments don't always put `yarn` on PATH.
- **`yarn build:stack` order**: must build `web/dist` first (it's an S3 asset).
- **Placeholder domains**: synth succeeds but reports Route53 lookup errors — expected.
- **`hello.ts` sends real SES email**: don't hit `/hello` endpoint without intent.
- **CDK account/region**: check `infrastructure/environment.ts` before any deploy.

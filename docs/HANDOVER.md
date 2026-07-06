# Handover — spatial-cartolith (Fuel Locations / GIS Optimal)
*Last updated: 2026-07-06*

## What it is

**Spatial Cartolith** — a GIS SaaS product: users enter a suburb, select a
business type (fuel station, bakery, café), and receive a scored map of
high-potential locations. Scores are based on traffic volume, demographics,
competition density, and accessibility. Positioned as an affordable
Australia-focused alternative to enterprise tools like Esri Business Analyst
and Placer.ai.

**GitHub**: TBD (private repo)  
**Target Domain**: TBD — placeholder `app.spatial-cartolith.example.com`  
**AWS Account**: `447259991240`, Region: `ap-southeast-2`  
**Status**: 🔶 Frontend UI complete (mock data), core GIS scoring not yet built

### Business Model / Pricing
| Tier | Price | Includes |
|------|-------|---------|
| Free Analysis | $0 | Basic location scoring, demographics, competition, basic report |
| Detailed Report | $20 | Multi-criteria analysis, revenue estimates, strategic insights, PDF download |
| Enterprise Consulting | Custom | Everything + custom criteria, dedicated GIS analyst |

## Current state

### Frontend — complete UI, mock data only
- `LandingPage.tsx` (`/`) — hero, features grid, pricing cards, CTA. ✅ Done
- `AnalyzePage.tsx` (`/analyze`) — suburb input, business type dropdown (Fuel ⛽ / Bakery 🥐 / Café ☕), interactive map, scored results panel, paywall modal. ✅ UI done, **all data is mock (6 hardcoded Brisbane locations)**
- `ContactPage.tsx` (`/contact`) — contact form. ✅ Done

### Backend — boilerplate only
- `handlers/` is scaffolded from template — email endpoints only, **no GIS scoring endpoints yet**

### CDK stack — ready but not deployed
- S3 + CloudFront + API Gateway + DynamoDB + SES in stack
- **PostgreSQL NOT in CDK** — local Docker only
- Domain placeholder `spatial-cartolith.example.com` must be replaced before any deploy

### Local PostGIS (Docker only)
- `docker-compose.yml` → `imresamu/postgis:16-3.4` (arm64/Apple Silicon native)
- Schema: `cartolith.lease_listings`, `cartolith.traffic_counts`, `cartolith.population_areas`
- SRID 4326 (WGS84). Lambda has NO path to this DB currently.

### Python ETL (`etl/`)
- `scripts/db.py` — connection via `DATABASE_URL` from `.env`
- `check_db.py` — sanity check / verify PostGIS connection
- `load_sample_data.py` — inserts fake Brisbane rows
- `requirements.txt` — psycopg, python-dotenv, geopandas stubs
- Real data loaders (ABS census, QLD traffic) not written yet

## Architecture

```
┌─────────────────┐         ┌──────────────────┐
│  React web app  │────────→│  Lambda + Fastify│
│  (Vite, :5173)  │  fetch  │  (:3000 local)   │
└─────────────────┘         └──────────────────┘
                                    ↓
                          [no DB connection yet]
                                    
┌─────────────────────────────────┐
│  Docker: PostgreSQL + PostGIS    │
│  (Local dev only, not in CDK)    │
│  Tables: lease_listings,         │
│  traffic_counts, population_areas│
│  Accessed by: Python ETL scripts │
└─────────────────────────────────┘
```

**To deploy to production:** Lambda must eventually talk to a hosted Postgres
(RDS, Neon, or Supabase). See task 7 in the roadmap below.

## Local Development
```bash
cd /workspaces/spatial-cartolith

# Start Docker PostGIS
docker compose up -d

# Start frontend
yarn dev:web      # http://localhost:5173

# Start backend
yarn dev:handlers  # http://localhost:3000

# Python ETL
cd etl
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/load_sample_data.py
```

## Known Issues
- **`yarn lint` broken** — ESLint 10 flat-config incompatibility (inherited template issue)
- **No real GIS data** — all map data is 6 hardcoded mock Brisbane locations
- **PostGIS not wired to Lambda** — Docker local only
- **Placeholder domain** — `spatial-cartolith.example.com` must be replaced before any AWS deploy

---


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

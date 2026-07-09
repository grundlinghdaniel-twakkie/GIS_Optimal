# Cartolith

**Fuel & EV charging site selection intelligence for Australia** (D-016).
Search any suburb, get a scored, ranked shortlist of candidate sites — with
**on-market commercial listings as first-class candidates** (D-017) — from
traffic volume (AADT), demographics (ABS Census), competition density and
accessibility, on a live MapLibre map. Backed by a real spatial-statistics
engine: **Getis-Ord Gi\*** hotspot analysis, **OLS regression**, **SVM
suitability modelling** and **Pearson correlation** over a 1 km analysis
grid (D-013/D-018). Positioned as the Australia-first alternative to US
enterprise tools like Placer.ai; sold as a $399 per-suburb comprehensive
GIS report, with other verticals served via consultancy.

> New to this repo? Read [docs/SPEC.md](docs/SPEC.md) — product spec and the
> live build checklist — then [docs/HANDOVER.md](docs/HANDOVER.md) for
> architecture history and gotchas, and
> [docs/ARCHITECTURE_AUDIT.md](docs/ARCHITECTURE_AUDIT.md) for a full audit
> of the technical decisions (ORM question, reproducibility gaps, deploy
> blockers) with prioritised recommendations.

## Stack

| Layer | Tech | Where |
|---|---|---|
| Frontend | React + Vite (TypeScript) | `web/` |
| API | Fastify on AWS Lambda (TypeScript) | `handlers/` |
| Infra | AWS CDK (API Gateway, CloudFront, S3, DynamoDB, SES) | `infrastructure/` |
| Spatial DB | PostgreSQL + PostGIS (local Docker for now) | `docker-compose.yml`, `db/` |
| Data loading | Python ETL scripts | `etl/` |

The repo is a yarn 4 monorepo (workspaces: `infrastructure`, `handlers`, `web`).
Node version: see `.nvmrc` (24).

## Local development — ephemeral environment, from scratch

Everything below is reproducible from a fresh clone with no hidden state:
the database schema is created by `db/init/*.sql`, and the ETL loaders
**self-download** their source data (ABS, OSM, TMR) into `data/raw/`
(gitignored cache) and upsert idempotently — so a clean machine goes from
`git clone` to a live map on real QLD data with the steps here.
(Two known reproducibility gaps — `yarn.lock` and `cdk.context.json` are
currently gitignored — are documented in
[docs/ARCHITECTURE_AUDIT.md §7](docs/ARCHITECTURE_AUDIT.md); the
`touch yarn.lock` step below exists only until the lockfile is committed.)

Prerequisites: Docker, Node 24 (`nvm use` reads `.nvmrc`), Yarn 4 via
corepack, Python 3.12+.

### 1. JavaScript workspaces

```bash
nvm use                 # Node 24
touch yarn.lock         # yarn 4 quirk while the lockfile is gitignored
corepack yarn install
```

### 2. Database (Docker PostGIS)

```bash
docker compose up -d db   # PostGIS 16/3.4; db/init/*.sql runs on a fresh volume
cp .env.example .env      # DATABASE_URL defaults match docker-compose.yml
```

### 3. ETL — build the database from nothing

```bash
cd etl
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/run_all.py              # everything below, in order
cd ..
```

Or step by step (what `run_all.py` runs):

```bash
python scripts/check_db.py             # sanity: connects, prints PostGIS version
python scripts/load_abs_population.py  # 546 QLD SA2 polygons + Census 2021 pop/income
python scripts/load_osm_pois.py        # ~10k competitor POIs (5 categories incl. fuel, EV)
python scripts/enrich_ev_chargers.py   # DC-fast vs AC chargers from stored OSM tags (D-018)
python scripts/load_qld_traffic.py     # 70k TMR AADT points
python scripts/load_listings.py        # commercial listings: CSV drop folder +
                                       # Domain API when DOMAIN_API_KEY is set (D-017)
python scripts/compute_analytics.py    # spatial stats (D-013/D-018): ~25k-cell hex grid,
                                       # Gi* hotspots, SVM suitability, OLS, correlations (~1 min)
```

Loaders are idempotent (re-run any time) and cache downloads in `data/raw/`;
delete a cache file to force a refetch (cadence per dataset in
[data/MANIFEST.md](data/MANIFEST.md)). `compute_analytics.py` fully rebuilds
its derived grid every run and applies its own schema
(`db/init/003_analytics.sql`), so it also works against a DB created before
the analytics tables existed — no `down -v` needed. Re-run it after any
loader refresh.

### 4. API + web dev servers

```bash
corepack yarn workspace handlers dev   # Fastify on :3000 (tiles + scoring)
corepack yarn workspace web dev        # Vite on :5173
```

### 5. Smoke test

```bash
curl -sI localhost:3000/tiles/population/10/947/593 | head -1   # HTTP 200, MVT
curl -sI localhost:3000/tiles/analytics/10/947/593 | head -1    # HTTP 200, hex surfaces
curl -s "localhost:3000/sites/?lat=-27.4698&lng=153.0251&business=takeaway&label=Brisbane" | head -c 300
# sites should include a "model" block (SVM/Gi*) and the first ones a
# "listing" block (on-market candidates, D-017)
```

Then open http://localhost:5173/analyze — searching Brisbane should show the
**Live data** badge with real Pacific Motorway sites. The **Opportunity**
layer (on by default — sparse emerald hexes: SVM-suitable cells nobody
serves yet, D-015) and the **Gi\* Hotspots** layer (market structure,
blue gap → red cluster) are mutually exclusive chips in the layers row. With the DB stopped the
app degrades to the deterministic mock and shows **Sample data** instead of
breaking (DECISIONS.md D-006) — the web app alone needs none of the above.

### Teardown / reset (ephemeral by design)

```bash
docker compose down -v      # drop DB + volume; re-run steps 2–3 to rebuild
rm -rf data/raw             # optional: also force fresh source downloads
```

## Commands (repo root)

- `yarn lint` — eslint across workspaces (currently broken; see HANDOVER.md)
- `yarn build:web` / `yarn build:stack` — TypeScript + CDK synth (web must
  build first so `web/dist` is available as an S3 asset)
- `yarn deploy` / `yarn destroy` — CDK deploy to AWS (**deploy-ready** apart
  from domain placeholders in `infrastructure/environment.ts`; no Postgres
  integration needed yet)

## Architecture

- **Frontend** (Vite React) and **API** (Fastify Lambda) are boilerplate; ready
  to deploy but have no GIS features yet.
- **Local PostGIS** (Docker) is standalone for development only; not integrated
  into CDK yet. Required for ETL and spatial query testing. Will move to AWS
  Postgres (RDS/Neon/Supabase) in phase 2.
- See [docs/HANDOVER.md](docs/HANDOVER.md) for the full architecture diagram,
  current blockers, and task roadmap.

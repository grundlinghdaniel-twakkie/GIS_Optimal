# AI handoff notes — read this before making changes

Written 2026-07-06 when this repo was forked from a personal CDK template.
Audience: any developer or AI assistant continuing the work. Keep this file
updated as tasks below are completed.

## What this project is

**Spatial Cartolith** — a GIS consultancy platform. The first app is a
**best business real-estate locator**: a user (e.g. someone opening a café)
looks at a map of available commercial lease listings, each scored by
nearby traffic volume, resident/worker population, demographics, and
competitor density. Australia-first (owner is in Brisbane / ap-southeast-2).

Similar commercial products exist (Esri Business Analyst / ArcGIS site
selection, Placer.ai, SiteZeus, Buxton, CARTO). The differentiator here is a
lightweight, Australia-focused, consultancy-friendly tool — not a data
moat. Don't over-engineer; ship a demo-able vertical slice.

## Current state (honest)

- The TypeScript monorepo (`web/`, `handlers/`, `infrastructure/`) is an
  **unmodified generic template** apart from renames: a Vite React starter, a
  Fastify-on-Lambda API with email/contact-form endpoints, and CDK stacks for
  S3+CloudFront+API Gateway+DynamoDB+SES. **None of it knows about GIS yet.**
- `docker-compose.yml` + `db/init/001_init.sql` give a local PostGIS 16 with a
  starter schema: `cartolith.lease_listings`, `cartolith.traffic_counts`,
  `cartolith.population_areas` (all SRID 4326, GIST-indexed, `raw JSONB` kept).
- `etl/` has Python scaffolding: `scripts/db.py` (connection),
  `scripts/check_db.py` (sanity check), `scripts/load_sample_data.py`
  (fake Brisbane rows). Real data loaders are **not written yet**.
- Deployment to AWS is **not ready**: `infrastructure/environment.ts` has
  placeholder domains, the account id there may not be the right one, the
  stack expects a Route53 hosted zone + an SSM param `/clerk/secretkey`, and
  Lambda has no path to Postgres (local-only DB for now). DynamoDB is still in
  the stack from the template; it can stay until a decision is made, but new
  spatial features must use PostGIS, not Dynamo.
- Auth: template references Clerk (`CLERK_SECRET_KEY` via SSM) — not wired up
  meaningfully. Ignore until the demo works.

## Conventions

- Yarn 4 workspaces; Node 24 (`.nvmrc`). Run `yarn lint` before committing.
- All geometries SRID 4326. Store source records in `raw JSONB`. ETL scripts
  idempotent (upsert on `(source, source_id)`).
- Secrets only in `.env` (gitignored). `.env.example` documents the shape.
  **Never commit credentials.**
- DB migrations: for now, edit `db/init/*.sql` and recreate the volume
  (`docker compose down -v`). Introduce a real migration tool (e.g. dbmate,
  Flyway, or node-pg-migrate) once the schema stabilises — task 6 below.

## Task list (in order — do the vertical slice first)

1. **ETL: real population data.** Download ABS Census 2021 DataPack GeoPackage
   for QLD SA2s; load boundaries + population + median income into
   `cartolith.population_areas`. Add `geopandas` to `etl/requirements.txt`
   (already stubbed in comments). Script: `etl/scripts/load_abs_population.py`.
2. **ETL: real traffic data.** QLD Dept of Transport publishes traffic census
   AADT data (data.qld.gov.au). Load into `cartolith.traffic_counts`.
3. **ETL: lease listings.** No free API; start with a manual CSV importer
   (`etl/scripts/load_listings_csv.py`) so demos work with hand-collected
   listings. Later: Domain commercial API (needs key) — check ToS.
4. **API: scoring endpoint.** Add a Fastify route `GET /api/listings?bbox=...`
   returning listings as GeoJSON with a score = weighted(nearest AADT,
   population within 1km, competitor count within 500m). Needs a pg client in
   `handlers/` reading `DATABASE_URL`. Keep queries in SQL (ST_DWithin,
   `<->` KNN), not in JS.
5. **Web: map UI.** Add MapLibre GL JS (free, no token) to `web/`; render
   listings from the API, color by score, popup with breakdown. Replace the
   template landing page.
6. **DB migrations tool** once schema churn slows.
7. **Later / AWS:** decide hosted Postgres (RDS vs Neon vs Supabase), fix
   `infrastructure/environment.ts` domains + account, remove or repurpose the
   DynamoDB construct, wire `DATABASE_URL` into the Lambda environment.

## Gotchas found during the fork

- **`yarn lint` is broken** (inherited from the template): fresh unpinned
  installs pull eslint 10, whose flat-config loader rejects the current
  `eslint.config.mts`. `jiti` and `@typescript-eslint/eslint-plugin` were
  added, but the config still needs migrating to proper flat-config plugin
  imports. Fix or pin eslint before relying on lint.
- **`yarn build:stack` requires `web/dist`** — run `yarn build:web` first
  (the stack stages the web bundle as an S3 asset). Synth then "finishes with
  errors" complaining about zero Route53 zones for
  `spatial-cartolith.example.com`; that's the expected placeholder-domain
  error, and TypeScript itself compiles fine.
- `yarn.lock` files are intentionally gitignored in this template (owner's
  choice) — an empty root `yarn.lock` is committed only so yarn treats the
  folder as a project root. Installs are unpinned; don't "fix" without asking.
- `handlers/lambdas/hello.ts` sends a real SES email when hit — don't spam it.
- Stack name is `Cartolith-<stage>`; resource names are prefixed
  `spatial-cartolith-`.

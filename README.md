# Spatial Cartolith

GIS consultancy platform. First product: **best business real-estate locator** —
score available commercial lease spots using traffic volumes, population /
demographics, and nearby competition, on a map.

> New to this repo? Read [docs/HANDOVER.md](docs/HANDOVER.md) first — it
> explains the current state, how the pieces fit together, and what to build
> next.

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

## Local development

### Minimal (frontend + API, no spatial features yet)

```bash
touch yarn.lock
yarn install
yarn build:web
# Then use CDK to deploy to AWS, or run frontend on localhost with yarn dev
```

### Full (add PostGIS for data loading & testing spatial queries)

```bash
# 1. JavaScript dependencies
touch yarn.lock
yarn install

# 2. PostgreSQL + PostGIS (optional, needed for ETL & task 1-6 of the roadmap)
docker compose up -d db
cp .env.example .env

# 3. Python ETL environment
cd etl
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/check_db.py
python scripts/load_sample_data.py
cd ..

# 4. Frontend dev server (without GIS backend yet)
cd web && yarn dev
```

**To reset the local Postgres volume:**

```bash
docker compose down -v && docker compose up -d db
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

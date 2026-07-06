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

```bash
# 1. Install JS deps (lockfiles are gitignored in this repo; the touch is
#    needed once so yarn treats this folder as a project root)
touch yarn.lock
yarn install

# 2. Start local PostGIS (schema in db/init/ is applied on first run)
docker compose up -d db

# 3. Environment
cp .env.example .env

# 4. Python ETL (optional, loads sample rows)
cd etl && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/check_db.py
python scripts/load_sample_data.py

# 5. Frontend dev server
cd web && yarn dev
```

Reset the database completely with `docker compose down -v && docker compose up -d db`.

## Commands (repo root)

- `yarn lint` — eslint across workspaces
- `yarn build:web` / `yarn build:stack`
- `yarn deploy` / `yarn destroy` — CDK (don't deploy yet; see TODO in
  `infrastructure/environment.ts` — domain/hosted-zone placeholders must be set,
  and the API is not connected to Postgres in AWS yet, only locally)

## Origin

Forked from a personal CDK template (`gary-template` on GitLab); renamed and
extended with PostGIS + ETL scaffolding for the Cartolith project.

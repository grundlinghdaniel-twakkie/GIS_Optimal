# Handover — fork & local-PostGIS setup session (2026-07-06)

What was done to turn the GitLab `cdk-template` into this repo, what was
verified working, and what to do next. For project context, conventions, and
the full task list, read [AI_HANDOFF.md](AI_HANDOFF.md).

## What was done

1. **Cloned** `gitlab.com:gazb/cdk-template` (full history) to
   `~/Desktop/spatial-cartolith`, removed the GitLab remote, pushed to GitHub
   (`garaxer/spatial-cartolith`).
2. **Renamed** all `gary-template` / `Template` identifiers to
   `spatial-cartolith` / `Cartolith`: root `package.json`, CDK stack name
   (`Cartolith-<stage>`), S3 bucket, CloudFront, API Gateway, DynamoDB table,
   OAI, email sender name, web page title.
3. **Replaced leftover domains** (`craigscounselling.com`) with
   `spatial-cartolith.example.com` placeholders in
   `infrastructure/environment.ts` (TODO comment there — must be a real
   Route53 zone before any deploy).
4. **Added local PostGIS**: `docker-compose.yml` (image
   `imresamu/postgis:16-3.4` — multi-arch; the official `postgis/postgis` is
   amd64-only and ran under slow emulation on this Apple Silicon Mac) +
   `db/init/001_init.sql` (postgis extension, `cartolith` schema:
   `lease_listings`, `traffic_counts`, `population_areas`, GIST indexes).
5. **Added Python ETL scaffolding** in `etl/`: venv-based, `scripts/db.py`
   (connection via `DATABASE_URL` from repo-root `.env`), `check_db.py`,
   `load_sample_data.py` (fake Brisbane rows, idempotent upserts). See
   `etl/README.md` for the real data sources to implement.
6. **Env handling**: `.env.example` added; `.env` is gitignored and stays
   local.
7. **Docs**: README rewritten; `docs/AI_HANDOFF.md` (project brief,
   conventions, ordered task list, gotchas) and this file.
8. **Install fixes**: root `yarn.lock` must exist for yarn 4 to treat the
   folder as a project root — it's gitignored, so fresh clones need
   `touch yarn.lock` first (documented in README), removed stale tracked
   `web/yarn.lock` (it made yarn treat `web/` as a separate project), added
   `jiti` and `@typescript-eslint/eslint-plugin` devDeps.

## Verified working (on this machine, 2026-07-06)

- `docker compose up -d db` → PostGIS 3.4.3 / Postgres 16.4, native aarch64,
  init SQL applied, all three tables present.
- `etl` venv + `check_db.py` + `load_sample_data.py` → 3 listings + 2 traffic
  rows loaded, re-run safe (upserts).
- `yarn install` (via `corepack yarn`), `yarn build:web` → clean Vite build.
- `yarn build:stack` → TypeScript compiles and the stack synthesises; only
  errors are the expected placeholder-domain Route53 lookups.

## Known broken / not done

- `yarn lint` fails (eslint 10 flat-config incompatibility inherited from the
  template — see gotchas in AI_HANDOFF.md).
- No GIS code in the app yet: API and web are untouched template code; Lambda
  has no Postgres connection. Start at task 1 in AI_HANDOFF.md.
- AWS deploy not attempted and not ready (placeholder domain, hosted zone,
  `/clerk/secretkey` SSM param, account id all unresolved).
- `local.env` (tracked, empty AWS placeholders) left as-is from the template.

## Environment notes for the next session

- Machine: Apple Silicon macOS; node 24 via nvm; `yarn` not on PATH in
  non-interactive shells — use `corepack yarn ...`.
- The Docker container is named `cartolith-db`; it was **stopped** at the end
  of this session (`docker compose up -d db` to restart; data volume
  `spatial-cartolith_cartolith-pgdata` persists unless `down -v`).
- The original template still lives at `~/Desktop/cdk-template` (GitLab
  remote). Its untracked `.env` contains real AWS keys — never copy those
  into this repo or commit them anywhere; consider rotating them.

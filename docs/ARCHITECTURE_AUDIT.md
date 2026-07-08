# Architecture Audit — Cartolith
*Written 2026-07-08. A full read-through of docs (SPEC, DECISIONS D-001…D-012,
HANDOVER, MANIFEST) and the actual code in `db/`, `etl/`, `handlers/`, `web/`,
`infrastructure/` — verifying that the technical decisions hold up, where the
code diverges from the docs, and what stands between today and a
reproducible-from-scratch ephemeral environment. No code was changed for this
audit; every finding is a recommendation, prioritised in §10.*

**Product framing (unchanged, confirmed):** Cartolith is the Placer.ai
analogue for Australia — a map of *viable places to build*, scored from data
we ingest and own ourselves (ABS Census, state AADT traffic, OSM POIs) via
checked-in ETL jobs, not third-party foot-traffic panels. Takeaway/QSR is the
self-serve funnel (D-011); **fuel and EV charging are the specialist $99 tier
and the consulting flagship** (D-012) — corridor and gap analysis, which is
exactly what AADT measures.

---

## 1. Verdict summary

| Decision | Verdict | Notes |
|---|---|---|
| D-001 PostGIS everywhere | ✅ Sound | Verified: every consumer is a PostGIS query; schema matches docs |
| No ORM — raw SQL via `pg` / psycopg3 | ✅ **Correct, keep it** | See §3 — the workload is un-ORMable; add a *migration tool*, not an ORM |
| D-002 file-first reproducible ETL | ✅ Sound, verified | All loaders self-download, cache, upsert; two gaps: stale rows, unpinned deps |
| D-003 GitHub Actions cron ETL | ✅ Sound | Right-sized; workflow not yet written (gated on prod DB) |
| D-004 dynamic MVT + CloudFront | ✅ Sound | One gap: no cache-busting story when ETL refreshes data (§5) |
| D-005 Neon free tier | ✅ Sound | One correction: Neon has **ap-southeast-2 (Sydney)** — use it, not ap-southeast-1 as written |
| D-006 graceful degradation seams | ✅ Sound, verified end-to-end | Web provider + API headers behave as documented |
| D-007 modelled visits, honest labels | ✅ Sound | Defensible differentiator; not yet built (M4) |
| D-009/D-010 config-not-code, verticals registry | ✅ Held in practice | One hidden cross-package contract found (§4.3) |
| Fastify-on-Lambda, one app local+prod | ✅ Sound | Minor pool-lifecycle bug (§4.4) |
| Repo reproducibility | ⚠️ **Two real gaps** | `yarn.lock` and `cdk.context.json` are gitignored (§7) — the biggest findings of this audit |
| Tests | ❌ Missing | The pure functions are ready for them; list in §8 |

Nothing here invalidates the architecture. The stack is unusually coherent
for its size: one spatial store, one HTTP app that runs identically locally
and in Lambda, pure SQL builders, config registries instead of branches, and
a demo that can't white-screen. The findings are about *hardening* —
reproducibility, cache lifecycle, cleanup of template remnants — not
redesign.

---

## 2. The system as built (verified against code, not docs)

```
                      ┌────────────────────────────────────────────────┐
                      │ ETL (Python, etl/scripts/) — no ORM, psycopg3  │
                      │  load_abs_population.py  ABS FeatureServer +   │
                      │                          Census DataPack zip   │
                      │  load_osm_pois.py        Overpass (+ mirror)   │
                      │  load_qld_traffic.py     TMR CSV, 1/500m sample│
                      │  All: download → data/raw/ cache → UPSERT      │
                      └───────────────────┬────────────────────────────┘
                                          ▼
                      ┌────────────────────────────────────────────────┐
                      │ PostGIS 16/3.4 (Docker local · Neon in prod)   │
                      │  cartolith.population_areas  546 SA2 polygons  │
                      │  cartolith.pois              ~10k pts, 5 cats  │
                      │  cartolith.traffic_counts    70,760 AADT pts   │
                      │  cartolith.lease_listings    (schema only, M4) │
                      │  Schema: db/init/*.sql — fresh-volume only     │
                      └───────────────────┬────────────────────────────┘
                                          │ pg Pool (max 8), raw SQL
                                          ▼
┌──────────────────────┐   ┌────────────────────────────────────────────┐
│ web/ React 19 + Vite │   │ handlers/ Fastify 5 — same app both modes  │
│ MapLibre GL          │──▶│  /tiles/:layer/:z/:x/:y  ST_AsMVT, registry│
│ provider seam:       │   │  /sites?lat&lng&business  candidates → 12× │
│  live → mock fallback│   │    metric queries → contract AnalysisResult│
│  + Live/Sample badge │   │  degrade: 204/503 + x-cartolith-data hdr   │
└──────────────────────┘   │  local :3000 · prod @fastify/aws-lambda    │
                           └────────────────────────────────────────────┘
Prod (M3, not deployed): CloudFront → S3 (web) + API GW → Lambda;
/api/tiles/* edge-cached 1d/30d; DATABASE_URL → Neon pooled.
```

Spot-checks performed:

- **Contract parity:** `handlers/src/scoring/score.ts` `ScoredSite` /
  `AnalysisResult` match `web/src/lib/sites.ts` field-for-field, including
  `detail.{aadt,population1km,competitorsWithin500m}`. The D-006 seam is real.
- **SQL injection surface:** the tile route only interpolates values from the
  compile-time layer registry (`registry.ts`); unknown layer ids 404 before
  any SQL is built. z/x/y and all user inputs in scoring are `$n`
  parameterised. **Pass.**
- **Idempotence:** all four loaders use `ON CONFLICT … DO UPDATE` on stable
  natural keys (`(source, area_code)`, `(source, source_id)`,
  `(source, site_id, year)`). Re-running is safe. **Pass** (with the
  stale-row caveat in §4.2).
- **EV gap-analysis direction:** `competition = clamp(100 − n×18)` and EV
  weights competition at 0.35 — *fewer* nearby chargers ⇒ *higher* score.
  That is the intended "sparsity is the opportunity" semantics. **Correct.**
- **Degradation:** tiles return 204 + `x-cartolith-data: unavailable` on DB
  failure; sites return 503 + header; web falls back to the deterministic
  mock and shows the Sample-data badge. **Matches D-006.**

---

## 3. The ORM question — audited and answered

**Current state:** no ORM anywhere. Node uses `pg` (raw pool + SQL strings
built by pure functions in `scoring/sql.ts` and `tiles/mvt.ts`); Python uses
psycopg3 with inline SQL; `requirements.txt` has SQLAlchemy/GeoAlchemy2
commented out "when needed".

**Verdict: raw SQL is the right call for this system. Do not add an ORM.**

The reasoning, so nobody re-litigates it later:

1. **The queries are the product.** Look at what the app actually runs:
   `ST_AsMVT`/`ST_TileEnvelope` tile assembly, `ST_DWithin` on geography
   casts, a window-function greedy-spacing dedupe (`CANDIDATES_SQL`), and
   density-apportioned population via
   `SUM(pop × ST_Area(ST_Intersection(...)) / ST_Area(geom))`. No ORM
   expresses any of these; every one would become `raw()` escape hatches —
   an ORM whose every query is raw is pure dependency weight.
2. **ORM PostGIS support is genuinely poor.** Prisma has no native geometry
   type (`Unsupported("geometry")`, no spatial query API). TypeORM/Drizzle
   have partial geometry column support but no spatial *functions*.
   SQLAlchemy+GeoAlchemy2 is the best of the bunch and would still add an
   abstraction layer over ETL scripts whose SQL is ~10 lines each.
3. **The codebase already has the discipline ORMs are bought for.** SQL
   lives in pure, unit-testable builder modules (D-009 functional core);
   table/column names come from config registries, not scattered strings;
   user input is parameterised. The injection audit above passed.
4. **The ETL side is even clearer:** psycopg3 + explicit upserts is the
   standard idiom for bulk geospatial loads. GeoAlchemy2 would buy nothing.

**What the no-ORM choice *does* obligate — and is currently missing:**

- **A migration tool (the real gap).** Today the schema exists only as
  `db/init/*.sql`, which Postgres executes *only on a fresh volume*. Any
  schema change requires `docker compose down -v` + full ETL re-run locally,
  and has **no path at all** on Neon prod (you can't down -v a hosted DB).
  This is fine right up until the first post-deploy schema change, then it's
  an outage. SPEC 2.8 already flags it; this audit promotes it to a
  pre-M3-deploy blocker.
  **Recommendation: [dbmate](https://github.com/amacneil/dbmate).** Plain-SQL
  up/down files (matches the repo's SQL-first style exactly), single static
  binary (trivial in GitHub Actions and local dev, no Node/Python coupling),
  `schema.sql` dump for review. Migration path: convert `db/init/001,002`
  into `db/migrations/0001_init.sql` … and have the compose init dir run
  dbmate instead — or simpler, keep init SQL for the Docker fresh-volume path
  and adopt dbmate from migration 0003 onward, with 0001/0002 marked as
  baseline. `node-pg-migrate` is the acceptable JS-native alternative if a
  yarn-only toolchain matters more than SQL files; dbmate wins on
  language-neutrality since Python ETL and Node API share this schema.
- **Optional, later, if SQL/TS drift ever bites:** a *type-checked query*
  layer — Kysely (typed query builder) or pgtyped (generates TS types from
  the actual SQL against a live DB). These are not ORMs; they keep the SQL.
  Not needed at current query count (~6 statements); revisit if `handlers/`
  grows past a dozen hand-written queries.

---

## 4. Data layer — detailed findings

### 4.1 Schema (db/init/*.sql) — good, three nits

Verified: SRID 4326 everywhere, GIST indexes on all geometry columns, `raw
JSONB` audit columns, natural-key uniques that the loaders upsert on,
`pois.category` btree index for the per-vertical filters. Nits:

- `traffic_counts.geom` is typed `geometry(Geometry, 4326)` "Point or
  LineString" — but the only loader writes Points and both the tile layer
  and `CANDIDATES_SQL` (`ST_X/ST_Y`) assume Points. Tightening to
  `geometry(Point,4326)` (or documenting the Point assumption) prevents a
  future LineString load from silently breaking scoring.
- No index supports `ORDER BY aadt DESC` inside the radius search; at 70k
  QLD rows the GIST-filtered set is small and this is a non-issue, but at
  national scale (~500k+ points) a `(aadt DESC)` btree or a composite
  strategy is the first thing to profile.
- `lease_listings` is schema-only (M4) — fine, but it will also need a
  `category`-style status column ("on market" badge) when it lands; design
  it in the dbmate migration, not init SQL.

### 4.2 ETL — reproducible and idempotent, two structural gaps

What's right (verified in code): every loader self-downloads to
`data/raw/<source>/` with cache-hit short-circuit; config (URLs, table
names, category maps, sampling rates) is entirely in `etl/config.py`
(D-009 held); Overpass loader sets a real User-Agent and falls back to the
kumi.systems mirror; the TMR loader samples 10m rows to 1/500m per
section+carriageway, keyed so re-runs are stable.

Gaps:

1. **Upserts never delete.** A POI that disappears from OSM (station closed
   — which *matters* for a competition metric) stays in `cartolith.pois`
   forever. Same for renumbered TMR sites within a year. Fix pattern:
   stamp rows with a per-run `refreshed_at` (or batch id), then within the
   same transaction `DELETE WHERE source = X AND refreshed_at < run_start`
   for full-snapshot sources (OSM, ABS). Traffic is naturally versioned by
   `year`, so old years should be *kept* — per-source policy, note it in
   MANIFEST.
2. **No "run everything" entry point.** Rebuilding the DB is three manual
   script invocations in the right venv. A trivial `etl/run_all.py` (or a
   repo-root `make etl`) that runs check_db + the three loaders in order
   would make the ephemeral-env story one command and be exactly what the
   future GitHub Actions workflow (D-003) calls.
3. **Dependencies unpinned.** `requirements.txt` uses `>=` ranges and no
   Python version is pinned (`.python-version` is even gitignored; local
   venv happens to be 3.14). For "reproducible from scratch", pin: either
   `pip freeze > requirements.lock` alongside the ranged file, or adopt
   `uv` (fast, generates a lockfile, one binary — good CI fit). Also
   uncomment-or-delete the speculative geopandas/SQLAlchemy lines; dead
   config invites drift.
4. Known data-quality tail (already in SPEC 2.8): truncated TMR
   descriptions ("Pacific Motorw…") should be cleaned at load; OSM
   `charging_station` lumps AC destination chargers with DC fast chargers —
   see §9 for why that matters to the EV tier.

### 4.3 One hidden cross-package contract

`SITE_METRICS_SQL` computes accessibility as
`COUNT(DISTINCT split_part(site_id, '_', 1))` — i.e. it *parses the ETL
loader's site_id format* (`{Road_Section_Id}_{Carriageway_Code}_{tdist}`)
inside handlers SQL. It works (verified against `load_qld_traffic.py`), but
it's a magic-string contract between two packages in D-009's sense, and it
will silently mis-count if NSW/VIC loaders (M4) choose a different id shape.
Cheapest durable fix: add a first-class `road_id` (or `section_id`) column
to `traffic_counts`, populated by loaders — that's also the first migration
to write once dbmate lands. Until then, a comment on both sides naming the
contract would do.

### 4.4 Connection handling (handlers/src/db.ts)

The lazy singleton pool (max 8) with the measured rationale in the comment
is right, and matches the browser-connection/fan-out math in HANDOVER. One
real bug: the error handler does `pool = null` without calling
`pool.end()`. After an idle-connection error (e.g. DB restart), the old
Pool object — and any healthy sockets it still holds — is orphaned while a
new pool is created on next use. Repeated DB blips leak connections; on
Neon free tier (connection-capped) that eventually manifests as refused
connections. Fix is three lines (capture, `void old.end().catch(...)`,
null). Also fine as-is but worth knowing: in Lambda each concurrent
execution environment owns its own pool of up to 8 — Neon's *pooled*
connection string (PgBouncer) is what absorbs that; never point Lambda at
the direct connection string.

---

## 5. Serving layer — tiles, scoring, API

### 5.1 Tile service — sound; one lifecycle gap

Verified: registry-driven (new layer = data), zoom-window 204s, empty-tile
204s, `Cache-Control: public, max-age=86400, s-maxage=604800`, CloudFront
`/api/tiles/*` behaviour with default TTL 1d / max 30d ordered ahead of the
uncached `/api/*` catch-all. This delivers D-004's "Lambda and DB round to
zero" economics.

**The gap: nothing busts the cache when ETL refreshes data.** OSM refresh is
monthly; with s-maxage=7d + CloudFront default 1d the edge serves stale
tiles for up to a week (or 30 days for hot tiles that keep revalidating —
maxTtl applies) after a data refresh. Two clean options, decide before M3:

- **Versioned tile paths** (preferred, zero-ops): `/tiles/v{n}/{layer}/…`
  where `v{n}` is a data version the web app fetches from a tiny
  `/api/meta` endpoint (uncached). ETL bumps a `data_version` row;
  old-version tiles age out naturally. No CloudFront API calls, works
  identically for any CDN, and gives the web app a "data as of…" label for
  free (good for credibility, D-007 spirit).
- CloudFront invalidation (`/api/tiles/*`) as the last step of the GitHub
  Actions ETL workflow — simpler today, but couples ETL to AWS credentials
  and costs $ beyond 1000 paths/month.

Minor: the tile route accepts `.mvt` suffix only on `y` — fine, matches the
web's URL builder; and `TILES.extent/buffer` (4096/64) are the standard
values.

### 5.2 Scoring endpoint — correct; two scale notes, one policy note

Verified: candidates = top-AADT points with 800m greedy spacing (the
`NOT EXISTS … better.rank < s.rank` pattern is a correct greedy dedupe);
per-candidate metrics parameterised; response sorted and shaped exactly to
the web contract; out-of-coverage returns the contract-shaped empty result +
`x-cartolith-data: empty` so the client mock takes over (D-006, verified in
`web/src/lib/provider.ts` including the in-flight coalescing).

- **N+1 by design:** 1 candidates query + 12 parallel metric queries per
  analysis. At max:8 pool this is two waves, measured fine locally. On Neon
  with a cold compute it will be the slowest path in the product. When it
  bites, the fix is folding `SITE_METRICS_SQL` into the candidates CTE via
  `LATERAL` — one round trip. Not a today problem; noting the escape hatch
  so it's a move, not a rethink (D-004 precedent).
- **No rate limiting.** `/sites` is the expensive endpoint (13 queries) and
  is uncached by design. Pre-revenue this is also the Neon-compute-hours
  budget's biggest risk from a single curl loop. `@fastify/rate-limit`
  keyed on IP, generous (e.g. 30/min), is an hour of work; add before the
  domain goes live, not after.
- **Premium gating is UI-only** — the API serves `business=fuel|ev` to
  anyone. This is *documented and accepted* in D-012 pre-revenue; keep the
  note alive in SPEC's M3 checklist so Stripe/accounts work includes moving
  the gate server-side (a `403` + upsell payload on premium verticals
  without entitlement).
- CORS is `origin: true` + credentials — right for local dev; in prod the
  API sits behind CloudFront same-origin so it's moot, but tighten to the
  real origin at M3 anyway (template default, not a decision).

### 5.3 Scoring maths — sane, with honest limits

`criteriaFromMetrics` normalisations (log-scaled AADT capped at 60k, linear
population/15k, −18/competitor, +25/road) are reasonable first-pass shapes
— log traffic is the right curve for "marginal car #50k matters less".
Two things to carry into M4's visits model (D-007): the caps are QLD-tuned
magic numbers living in `NORMS` (correctly config-ised, D-009 ✓) and should
be re-derived per state at go-national; and accessibility's
"distinct road sections within 400m" is a proxy for corner/intersection
quality — fine, but label it honestly in report copy ("road network
density"), consistent with the D-007 honesty posture.

---

## 6. Infrastructure — deploy-readiness audit

Verified: `cdk synth` passes offline (context pre-seeded), CloudFront
behaviours ordered correctly, web deployed from `web/dist` asset,
`DATABASE_URL` env plumbed to the Fastify Lambda, cert stack does DNS
validation against the hosted zone.

Findings, in order of bite-you-at-deploy likelihood:

1. **Clerk SSM parameter is a hidden deploy prerequisite.**
   `stack.ts` reads `/clerk/secretkey` via
   `ssm.StringParameter.valueForStringParameter`. Synth is fine (deferred
   resolution) but **deploy fails** unless that parameter exists in the
   target account — and Clerk isn't used by anything until M4 accounts.
   Either create a placeholder parameter as a documented M3 step, or
   (better) delete the reference until accounts land. Add to
   NEEDED_FROM_YOU/M3 checklist.
2. **Template remnants with cost/behaviour footguns** (all known, all still
   present): DynamoDB table (unused for spatial, still created + IAM-granted
   to the Fastify Lambda), `hello.ts` (**sends real SES email** on GET, and
   is wired into the stack at `/hello`), `OverdueCheckerResource`
   (commented out — delete). SPEC M3 already lists "remove/repurpose";
   this audit's addition: do it *before* first deploy, not after — the
   surface you never deploy needs no cleanup migration.
3. **Domain placeholders** (`app.spatial-cartolith.example.com`) — known,
   owner-gated. Remember the paired step recorded in HANDOVER: when the real
   domain lands, delete the pre-seeded hosted-zone entries from
   `cdk.context.json` and re-synth once with credentials.
4. **D-005 region correction:** the decision text says "ap-southeast-1 or
   closest". Neon offers **ap-southeast-2 (Sydney)** — same region as the
   stack. Use it; Singapore would add ~100ms to every uncached tile and
   every scoring wave. Update D-005 when the Neon project is created.
5. Lambda bundling of `pg` via esbuild is fine (pure-JS driver, no native
   addon in the default path). No container image needed — consistent with
   D-003's reasoning for keeping GDAL out of Lambda.

---

## 7. Reproducibility / ephemeral-environment audit ⭐

*The owner requirement: anyone should be able to spin up web + API + DB and
run the ETL jobs from a fresh clone, and tear it all down, with no hidden
state. The data layer already achieves this (D-002 works as designed —
verified: loaders rebuild the DB from nothing). The JS/infra toolchain does
not, for two self-inflicted reasons.*

### 7.1 P0 — `yarn.lock` is gitignored

`.gitignore` excludes `yarn.lock`; every fresh clone resolves dependencies
anew (hence the `touch yarn.lock` ritual in README/HANDOVER — that exists
only to stop Yarn complaining, it pins nothing). Consequences: no
deterministic installs, no reproducible builds, silent breakage when any of
~40 direct deps releases (the repo has already lived one ESLint-10 breakage
of exactly this shape), and CI (M3's ETL workflow, any future build action)
can't cache or verify. **There is no upside to this** for an app repo — the
lockfile-in-git rule exists precisely for the "ephemeral environment,
reproducible from scratch" requirement.
**Fix:** remove `yarn.lock` (and while there, `.yarn/`— check it's only
cache) from `.gitignore`, commit the lockfile, delete the `touch yarn.lock`
steps from all docs, use `yarn install --immutable` in CI. Same for
`web/.yarn` if present.

### 7.2 P1 — `cdk.context.json` is gitignored but load-bearing

HANDOVER states offline synth "relies on pre-seeded `cdk.context.json`" —
but the file is gitignored, so `yarn build:stack` on a fresh clone (or in
CI, or on a machine without AWS credentials) fails hosted-zone lookup. The
file exists locally (verified in `infrastructure/`), it's just not
committed. AWS's own guidance is to commit this file.
**Fix:** un-ignore and commit `infrastructure/cdk.context.json`. It contains
only hosted-zone ids/names — not secrets.

### 7.3 P2 — Python environment pinning

Covered in §4.2 item 3: ranged `requirements.txt`, gitignored
`.python-version`, no lockfile. Pin interpreter (a committed
`.python-version` or a `requires-python` line if moving to
`pyproject.toml`/uv) and freeze deps. Right now the venv is Python 3.14 and
nothing records that.

### 7.4 P2 — no single bootstrap entry point

The full from-scratch sequence is ~10 commands across three toolchains
(documented now in the README — see below). It works, but each manual step
is a place to diverge. When touching code next, a repo-root `Makefile` (or
`justfile`) codifying it would collapse the whole thing:

```
make up      # docker compose up -d db (wait healthy) + yarn install
make etl     # venv + requirements + three loaders (idempotent)
make dev     # handlers :3000 + web :5173
make smoke   # curl tile + curl sites, assert 200/contract
make nuke    # docker compose down -v; rm -rf data/raw (optional flag)
```

`make smoke` matters more than it looks: it's the same check the future CI
workflow runs, and it turns "is my ephemeral env actually working" into one
command. (The two curl commands already exist in HANDOVER; they just need a
home.)

### 7.5 What already works (credit where due)

- `docker compose up -d db` + `db/init/*.sql` on fresh volume + healthcheck
  — the DB layer is genuinely ephemeral; `down -v` is a documented
  non-event (D-002 achieved).
- Loaders self-download with local caching — a rebuild without network
  re-downloads is fast; deleting `data/raw/` forces a clean fetch.
- One `.env` (from `.env.example`) drives ETL and handlers alike; sensible
  localhost defaults are baked in so the happy path even works with no
  `.env` at all.
- The web app runs against nothing (mock provider) — the frontend is
  ephemeral-friendly by design.

The README's local-development section has been rewritten (same commit as
this audit) into a verified from-scratch → smoke-test → teardown runbook.

---

## 8. Testing & quality

No tests exist. The architecture has deliberately concentrated logic into
pure modules (D-009), so the highest-value tests are cheap — in priority
order:

1. `handlers/src/scoring/score.ts` — `criteriaFromMetrics` (caps, clamps,
   log curve), `composite` (weights sum ×), `bearingDeg`/`siteName`
   (compass/format edges), and a **weights-sanity test asserting each
   vertical's weights sum to 1.0** (they do today; nothing enforces it).
2. `handlers/src/tiles/mvt.ts` — `isValidTile` boundary cases (negative,
   non-integer, x=2^z), `buildTileQuery` snapshot per registry layer
   (locks the injection surface: assert only registry constants appear).
3. `handlers/src/scoring/sql.ts` — snapshot the two SQL strings; assert
   parameter count and that `SEARCH` constants are interpolated where
   expected.
4. Contract test: a fixture `AnalysisResult` from the API type-checks
   against `web/src/lib/sites.ts` types (compile-time is enough — a tiny
   shared-type import or a `tsd`-style test file).
5. ETL: `sampled_rows` (the 500m sampler) is pure-ish and testable with an
   in-memory CSV; the upsert loops are thin enough to leave to the smoke
   test against Docker PostGIS.

Jest is already configured in `handlers/`. Also standing: `yarn lint` is
broken repo-wide (inherited ESLint 10 flat-config issue) — fix or pin down
before it trains people to ignore CI red.

---

## 9. Fuel & EV specialist tier — data fitness check

The owner's product intent — *"a map of viable places to build EV or fuel
stations"* — is well served by the current data spine for **corridor
capture** (AADT is the fuel/EV site metric, D-011/D-012 reasoning holds and
the scoring direction is implemented correctly per §2). Gaps to close as the
$99 tier matures, all consistent with the "data we store or make ourselves"
constraint:

- **DC vs AC chargers:** OSM `charging_station` is ingested as one
  category. For gap analysis, a Tesla destination AC post and a 350kW hub
  are not competitors in the same market. OSM tags (`socket:*`,
  `charging_station:output`, `capacity`) are patchy but present — parse
  them into `pois.raw` (already stored) and a `subcategory` column; treat
  DC-fast as the EV competition set. ETL-only change.
- **Grid feasibility (the real EV moat):** distribution network operators
  publish hosting-capacity / available-network-capacity maps (Energex &
  Ergon for QLD, Ausgrid/Endeavour for NSW). A site with traffic but no
  spare feeder capacity is not viable. Even a coarse "distance to zone
  substation with headroom" layer would be a differentiator nothing
  self-serve offers in AU. Candidate M4+ dataset; verify licence terms per
  MANIFEST discipline.
- **Fuel ground truth & prices:** the QLD/NSW fuel-price APIs (owner-gated,
  NEEDED_FROM_YOU) double as an authoritative station list to
  cross-validate the OSM fuel layer, plus the realtime layer Placer can't
  match.
- **Highway context:** rest areas / service-centre designations and truck
  route classifications (TMR publishes both) sharpen both fuel and EV
  corridor scoring — registry-shaped additions (new layers = data, D-004).
- **Trade-area honesty:** radius catchments understate highway sites (the
  catchment is the corridor, not the circle). The M4 isochrone work matters
  *most* for exactly this premium tier; worth sequencing it with, not
  after, the fuel/EV report polish.

None of this blocks the current tier; it's the roadmap that makes $99
defensible.

---

## 10. Prioritised recommendations

**P0 — do before anything else touches the repo**
1. Commit `yarn.lock` (un-ignore); drop the `touch yarn.lock` ritual from
   docs; `--immutable` in future CI. (§7.1)
2. Commit `infrastructure/cdk.context.json` (un-ignore). (§7.2)

**P1 — before M3 deploy**
3. Adopt dbmate; baseline the two init SQL files; first real migration adds
   `traffic_counts.road_id` (kills the `split_part` contract, §4.3). (§3)
4. Decide tile cache-busting: versioned tile paths (recommended) or
   CloudFront invalidation in the ETL workflow. (§5.1)
5. Resolve the `/clerk/secretkey` SSM deploy prerequisite (delete the
   reference until accounts land). Remove `hello.ts`/SES route, DynamoDB
   construct, dead `OverdueCheckerResource` before first deploy. (§6)
6. `@fastify/rate-limit` on `/sites`. Fix the pool-leak-on-error in
   `db.ts` (`end()` before nulling). (§5.2, §4.4)
7. Neon project in **ap-southeast-2**; update D-005 text. (§6)

**P2 — hygiene, any time**
8. Pin Python (commit `.python-version`, freeze/lock requirements or move
   to uv); prune commented-out deps. (§4.2, §7.3)
9. `etl/run_all.py` + repo-root `Makefile` (`up/etl/dev/smoke/nuke`) —
   the one-command ephemeral env, and the exact body of the future GitHub
   Actions ETL workflow. (§7.4)
10. Stale-row strategy per source (refresh-stamp + prune for OSM/ABS; keep
    years for traffic); record policy in MANIFEST. (§4.2)
11. Unit tests in §8's order; fix `yarn lint`.
12. ETL data-quality tail: TMR description cleanup, charger AC/DC
    subcategory. (§4.2, §9)

**Explicitly re-affirmed (no action): no ORM** — raw SQL through `pg`
/psycopg3 with pure builders is the correct architecture for a
PostGIS-centric product; the missing piece was migrations, not object
mapping. (§3)

# Handover — Cartolith (spatial-cartolith)
*Last updated: 2026-07-09. For developers and AI assistants continuing this work.*

> Read order for a new session: [WORKLOG.md](WORKLOG.md) (**what happened,
> session by session — start here for current status**) → [SPEC.md](SPEC.md)
> (what to build, live checklist) → [DECISIONS.md](DECISIONS.md) (D-001…D-021,
> why everything is the way it is — do not re-derive) →
> [NEEDED_FROM_YOU.md](NEEDED_FROM_YOU.md) (owner-gated actions) →
> [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md) (full technical audit with
> prioritised recommendations) → this file (state, commands, gotchas).

## What it is

**Cartolith** — **fuel & EV charging site selection intelligence for
Australia** (D-016), positioned as the Australia-first alternative to
Placer.ai, built entirely on open Australian data (ABS Census, state AADT
traffic counts, OSM) plus commercial listings, with a published
spatial-statistics engine (Gi*, OLS, SVM, Pearson). Users search any suburb
and get a ranked shortlist of sites — on-market listings first — on a live
map. Other verticals are consultancy engagements.

**GitHub**: `garaxer/spatial-cartolith` (primary) — mirrored to
`grundlinghdaniel-twakkie/GIS_Optimal` (push `main`+`dev` to both when syncing)
**Branches**: work on `dev`; `main` kept fast-forwarded to it
**Target Domain**: TBD — placeholder `app.spatial-cartolith.example.com`
**AWS Account**: `447259991240`, Region: `ap-southeast-2`
**Status**: ✅ M1 + M2 + M2.5 (spatial analytics engine) + **M2.6 (Fuel &
EV pivot, D-016/D-017/D-018)** + **M2.7 (layer workspace & geospatial v2,
D-019…D-021)** complete — the product is fuel & EV site selection:
on-market listings scored as candidates (water-masked to land),
Gi*/OLS/SVM statistics painted as four map surfaces, other verticals
behind consultancy doors. See [WORKLOG.md](WORKLOG.md) for the
session-by-session record.
🔶 Not deployed (M3 gates on owner actions: domain, Neon, Stripe, Domain
API key for live listings).
**Constraint (owner, 2026-07-09)**: stays fully local (Docker PostGIS) until
a later milestone; keep the README stand-up-from-nothing runbook current for
colleagues; design toward easy ephemeral environments (DBs and other
non-ephemeral resources stood up separately).

### Verticals & pricing (D-016, owner decision 2026-07-09)

**The product is Fuel & EV.** Supersedes the takeaway-hero framing
(D-011/D-012) and the $299/$399 split (D-014).

| Tier | Price | What |
|------|-------|------|
| Free GIS preview | $0 | **EV ⚡ (default) & Fuel ⛽** — unlimited searches, ranked shortlist incl. on-market listings, Opportunity + Gi\* surfaces, population/competitor layers |
| Fuel & EV comprehensive GIS report | **$399 AUD /suburb** | Full statistical working: Gi\* hotspot & gap mapping, SVM suitability (CV AUC printed), OLS regression (drivers, p-values), Pearson correlations, listings scored & linked, DC-fast vs AC split, board-ready PDF |
| Consultancy | Custom | Takeaway 🍔 / Café ☕ / Restaurant 🍽️ (painted doors → `ConsultancyModal` → /contact) + fuel/EV network & portfolio work |

- **EV is the default vertical**: corridor/gap analysis (traffic 0.4,
  competition 0.35 — fewer nearby chargers = stronger case); OLS shows the
  QLD charger network is under-explained by demand (R²=0.17) — the
  first-mover pitch.
- All prices come from `web/src/lib/constants.ts` `PRICES` — never hard-code one.
- Gating is **UI-only** until Stripe + accounts (M3); the API still serves
  every vertical — known and accepted pre-revenue.

## What shipped

### Milestone 1 (2026-07-06) — brand + front door
- Rebranded template ("GIS Optimal") → **Cartolith**; emerald-on-slate design
  system; template cruft removed (incl. leftover cattle-site code).
- Landing page: live pitched MapLibre hero map (drifting camera, pulsing
  scored sites), floating top-sites product card, verticals strip,
  how-it-works, data/methodology + competitor table, pricing, CTA, footer.
- `/analyze` workspace: full-bleed map, floating panels, live AU suburb
  autocomplete (Photon, AU-bbox), ranked results, criteria panel, paywall.

### Milestone 2 (2026-07-07) — real data, fully offline
- **ETL (QLD scope; schema national)** — idempotent Python loaders, raw files
  cached in `data/raw/` (gitignored), sources in `data/MANIFEST.md`:
  - `load_abs_population.py`: 546 SA2 polygons (ABS FeatureServer, paged
    GeoJSON, server-generalised) + Census 2021 G01/G02 → 5.14M population ✓
  - `load_osm_pois.py`: 9,780+ competitor POIs — restaurants 2,949, cafés
    2,678, fast food 2,433, **fuel 1,720**, **EV chargers 236** (Overpass +
    mirror fallback; 406 without a User-Agent header)
  - `load_qld_traffic.py`: 70,760 AADT points (TMR CSV has rows every 10m —
    sampled 1/500m), max 92k veh/day
- **Vector tile service** (`handlers/`): `GET /tiles/{layer}/{z}/{x}/{y}` —
  ST_AsMVT from PostGIS, layer registry (population/pois/traffic — new layer =
  registry entry), long-TTL cache headers, 204 + `x-cartolith-data` degrade.
  Same Fastify app locally (:3000) and in Lambda.
- **Scoring API**: `GET /sites?lat&lng&radius_km&business` — candidates =
  highest-AADT road points within radius (800m spacing, 5km default since TMR
  covers state-declared roads only); per-site SQL metrics (density-apportioned
  population 1km, competitors 500m by vertical category, road-count access);
  returns the web `AnalysisResult` contract exactly.
- **Web**: population choropleth + competitor-dot vector layers with toggles
  (+ locked 🔒 Traffic/Income showcase chips → report modal); provider seam —
  live API → coalesced in-flight requests → offline mock fallback with
  **Live data / Sample data badge**; basemap switcher (Dark/Light/Streets),
  fullscreen; OSM/ABS/TMR attribution; polished report ($39) and specialist
  ($99 + consult) modals.
- **Infra readiness**: CloudFront `/api/tiles/*` cached behavior ahead of
  uncached `/api/*`; `DATABASE_URL` env on the fastify Lambda; `cdk synth`
  **passes offline** (hosted-zone lookups pre-seeded in
  `infrastructure/cdk.context.json` — delete those entries when the real
  domain lands, then synth once with credentials).

Verified end-to-end in a browser: Brisbane takeaway analysis renders live
Pacific Motorway sites (AADT 69,861 · pop-1km 11,572 · real competitor
counts), Live badge, real tile layers.

### Milestone 2.5 (2026-07-09) — spatial statistics engine (D-013) + enterprise pricing (D-014)

The scores now rest on named, published GIS methods, precomputed in ETL and
served as plain PostGIS rows — sklearn/scipy never enter the Lambda.

- **Analysis grid** (`etl/scripts/compute_analytics.py`): 25,265 ~1km
  hexagon cells (`ST_HexagonGrid`, EPSG:3857) covering the traffic/POI
  footprint; per-cell features aggregated in SQL — mean/max AADT, distinct
  road sections, density-apportioned population, SA2 median income, POI
  counts per category. Fully rebuilt every run (derived data → no stale
  rows); the script applies its own DDL (`db/init/003_analytics.sql`) so a
  live DB needs no `down -v`.
- **Getis-Ord Gi\* hotspots** per vertical on existing-competitor counts —
  numpy implementation of the published statistic (Getis & Ord 1992; Ord &
  Getis 1995), binary KNN-8 weights incl. self, two-tailed p, ArcGIS-style
  90/95/99% confidence classes (`hot-99` … `cold-99`). Brisbane CBD is
  hot-99 on all five verticals; cold/not-significant cells on high-traffic
  corridors are the gap story.
- **SVM suitability** per vertical: RBF-kernel SVM on presence/absence of
  the vertical's POIs; features = log traffic, log population, income,
  road-section density, log *other* commercial activity (target category
  excluded — no label leakage); Platt-calibrated probabilities
  (`CalibratedClassifierCV`); **5-fold CV ROC-AUC 0.94–0.98** at first run,
  stored per model in `cartolith.analytics_models` for honest report copy.
- **Pearson correlations**: 36-pair feature matrix with p-values (strongest:
  café~restaurant density r=0.86) + per-feature point-biserial r against
  each vertical's label — the "r values" for the report.
- **Serving**: new registry tile layer **`analytics`** over the
  `cartolith.analytics_cells` view (one layer, five verticals — client
  filters the `business` property exactly like `pois.category`; zero
  changes to the tile query builder). `SITE_METRICS_SQL` LEFT-joins the
  containing cell; the contract gains an **optional `ScoredSite.model`**
  block (`suitability` 0–100, `hotspotZ`, `hotspotClass`) — mirrored in
  `web/src/lib/sites.ts` and generated plausibly by the offline mock. The
  composite heuristic score is *unchanged*; model outputs ship alongside
  (blending is an M4 decision with the visits model).
- **Web (reworked after owner review — D-015)**: the flagship map surface is
  **Opportunity** = `suitability / (1 + same-category POIs in cell)`
  ("modelled suitable, currently unserved") — computed in the
  `analytics_cells` view, sparse emerald hexes, **default ON**; **Gi\*
  Hotspots** is the secondary market-structure view with a ramp spanning the
  real z range (metro cores hit z≈90 — a ramp capped at 2.576 blankets the
  city, the original mistake). The two surfaces are **mutually exclusive**
  radio chips (stacked fills hide each other). Population choropleth now
  defaults OFF. Spatial statistics block in the site detail panel;
  methodology copy across landing/pricing/report modals. Pricing reframed
  to $299/$399 (D-014). Screenshot-verified in-browser (Playwright +
  swiftshader).
- **Landing (Placer-benchmark polish)**: statistics-led hero subhead, model
  chips (SVM/Gi\*) on the floating product card, hard-number trust row;
  new **Methodology section** (`web/src/components/Methodology.tsx`,
  `#method` + nav link) — Gi\*/SVM/Pearson method cards and a data-stats
  strip fed from `DATA_STATS` in `web/src/lib/constants.ts` (update those
  figures after a materially different ETL run); CTA copy sells the
  Opportunity layer.
- **`etl/scripts/run_all.py`**: one-command full pipeline (check_db → 3
  loaders → analytics) — closes audit §7.4 and is the future GitHub Actions
  workflow body. New Python deps: numpy/scipy/scikit-learn (ETL-only).

Verified: analytics ETL ~1 min against local PostGIS; `/sites` returns the
model block for takeaway/fuel/ev (top EV site: Pacific Motorway, 76k
veh/day, 0 competitors, suitability 76, hot-99); analytics tiles 200 over
Brisbane; handlers tsc + web prod build clean; map surfaces + landing
screenshot-verified with Playwright (chromium, swiftshader flags — see
Gotchas).

### Milestone 2.6 (2026-07-09) — Fuel & EV pivot (D-016/D-017/D-018)

- **Product**: EV (default) + Fuel unlocked, first in every list; takeaway/
  café/restaurant are greyed **consultancy painted doors** (`tier:
  'consult'` on `BUSINESS_OPTIONS`) opening `ConsultancyModal` → /contact.
  One price: **$399/suburb** (`PRICES.report`; the `specialist` key is
  gone).
- **Listings as candidates (D-017)**: `load_listings.py` imports
  `data/listings/*.csv` (12-site sample seed in repo, `source='sample'`)
  and, when `DOMAIN_API_KEY` is set, Domain commercial search (buy+lease,
  QLD). `LISTING_CANDIDATES_SQL` leads the `/sites` shortlist (nearest
  counted road ≤1.2 km supplies AADT); corridor points fill the rest.
  Contract: `ScoredSite.listing` (address/type/rent/area/url/source) in
  API + web + mock; gold "On market" badges, marker rings + $ tag,
  detail-panel listing box with "View listing →" when a URL exists.
- **OLS regression (D-018)**: per-vertical coefficients/SE/t/p +
  standardised betas + R² in `analytics_models` (`kind='ols'`). EV R²=0.166
  vs fuel 0.42 — print it, it's the pitch.
- **DC-fast split (D-018)**: `enrich_ev_chargers.py` classifies chargers
  from stored OSM tags (121 DC-fast / 16 AC / 99 unspecified of 236) into
  `pois.subcategory`; `grid_cells.n_dc_fast` aggregated; in the
  correlation matrix, deliberately NOT an EV model feature (label subset).
- **Map crispness**: animated active-surface pill (top centre) names the
  layer on every switch; emerald outlines on opportunity ≥ 0.6 cells;
  analysis chips disabled with an explanatory tooltip when data state is
  'sample' (outside QLD coverage — this was why "nothing changed" when
  toggling layers over non-QLD searches).
- **Landing**: fuel/EV hero + EV product card, 4-method Methodology (OLS
  card added), pricing Free / $399 report / Consultancy, refocused copy.
- Schema: `db/init/004_fuel_ev.sql` (idempotent ALTERs; compute_analytics
  applies 003 + 004). ETL order: check_db → abs → osm →
  **enrich_ev_chargers** → traffic → **load_listings** → compute_analytics
  (run_all.py updated).
- **Interactive analysis (D-019, same day)**: listing sale/lease/rent chip +
  price/area + "View listing" link in site popups
  (`lease_listings.listing_type`, `SiteListing.listingType`); both hex
  fills are clickable (`interactiveLayerIds`) → cell-statistics popup
  (tile attrs gained `aadt_mean`/`population`); dropdown = EV + Fuel + one
  "Other business types" consultancy entry (`OTHER_VERTICALS` in
  `lib/sites.ts`); **scoring-priority sliders** re-rank sites + markers
  live (`VERTICAL_WEIGHTS` exported from `lib/scoring.ts`; composite
  recomputed client-side, normalised).

### Milestone 2.7 (2026-07-09) — layer workspace & geospatial v2 (D-019…D-021)

Two owner-feedback rounds in one day; full task-by-task detail in
[WORKLOG.md](WORKLOG.md). Headlines:

- **ArcGIS-style workspace** on /analyze: eye-toggle layer list (candidate
  sites, competitors, traffic, population, income — all unlocked),
  **Location intelligence** section with four customer-named statistical
  surfaces: *Opportunity zones* (flagship) · *Demand gap* (OLS regression,
  new `ols_gap` per cell) · *Suitability model* (SVM) · *Competition
  hotspots* (Gi*). Scoring weights are internal (owner call) — layer
  visibility still adapts the model ("scored on visible layers" badge).
- **Same-origin API**: Vite dev+preview proxy `/sites` + `/tiles` → :3000;
  `API_BASE` defaults to `''`; tile templates expand via `window.location`
  (MapLibre needs absolute URLs). Fixes every forwarded-port/tunnel viewer —
  this was why surfaces "didn't render" for remote browsers.
- **Water mask**: ABS Mesh Block 2021 'Water' polygons (911 QLD) in
  `cartolith.water_areas` (`load_abs_water.py`, `db/init/004_water.sql`);
  both candidate SQLs exclude water — no more sites on river bridges.
- **Scoring 6 s → ~1.5 s**: `jit=off` on the pg pool (PostGIS JIT
  pathology; 673 → 205 ms per site-metrics query).

## Architecture

```
┌──────────────────┐  fetch /sites, tiles  ┌─────────────────────────┐
│ React 19 web app │──────────────────────→│ Fastify (handlers/)     │
│ Vite, :5173      │   provider seam w/    │ :3000 local = same code │
│ MapLibre GL      │   offline-mock fallbk │ as Lambda (@fastify/    │
└──────────────────┘                       │ aws-lambda)             │
                                           └───────────┬─────────────┘
                                                   pg pool (max 8)
                                                       ↓
                                    ┌──────────────────────────────────┐
                                    │ Docker PostGIS 16/3.4 (:5432)    │
                                    │ cartolith.population_areas (546) │
                                    │ cartolith.pois (10k)             │
                                    │ cartolith.traffic_counts (70k)   │
                                    │ cartolith.grid_cells (25k hexes) │
                                    │ cartolith.grid_analytics (×5)    │
                                    │ cartolith.analytics_models       │
                                    │ cartolith.analytics_cells (view) │
                                    │ cartolith.lease_listings (M4)    │
                                    └──────────────────────────────────┘
                                          ↑ Gi*/SVM/Pearson precomputed by
                                            etl/compute_analytics.py (D-013)
Prod (M3): S3+CloudFront web · Lambda API · /api/tiles/* edge-cached · Neon PostGIS
```

## Local development

```bash
cd /workspaces/spatial-cartolith
docker compose up -d db          # PostGIS; db/init/*.sql runs on fresh volume
corepack yarn workspace handlers dev   # API on :3000
corepack yarn workspace web dev        # web on :5173 (vite server.host=true)

# Rebuild the database from nothing (loaders self-download + upsert):
cd etl && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/run_all.py        # check_db → 3 loaders → compute_analytics
# …or run the steps individually; see README. After any loader refresh,
# re-run scripts/compute_analytics.py (~1 min, full grid rebuild).
```

Smoke tests:
```bash
curl localhost:3000/tiles/population/10/947/593   # 200, ~20KB MVT
curl localhost:3000/tiles/analytics/10/947/593    # 200, hex stat surfaces
curl "localhost:3000/sites/?lat=-27.4698&lng=153.0251&business=takeaway&label=Brisbane"
# each site should carry a "model" block (suitability, hotspotZ, hotspotClass)
```

## Key files

| Area | Files |
|---|---|
| Contracts (shared shape) | `web/src/lib/sites.ts` (types = API response), `handlers/src/scoring/score.ts` |
| Vertical config (weights, premium flags) | `handlers/src/scoring/verticals.ts` + mirror `web/src/lib/scoring.ts` + `BUSINESS_OPTIONS` in `web/src/lib/sites.ts` |
| Constants (no magic strings) | `etl/config.py`, `handlers/src/config/index.ts`, `web/src/lib/constants.ts` (incl. `PRICES`) |
| Tile service | `handlers/src/tiles/{registry,mvt}.ts`, `routes/tiles.ts` |
| Scoring | `handlers/src/scoring/sql.ts` (pure SQL builders), `routes/sites.ts` |
| Spatial analytics (D-013/D-018) | `etl/scripts/compute_analytics.py` (Gi*/SVM/OLS/Pearson), `db/init/003_analytics.sql` + `004_fuel_ev.sql`, analytics constants in `etl/config.py`, map layers in `web/src/components/MapWidget.tsx` |
| Listings (D-017) | `etl/scripts/load_listings.py` (CSV + Domain client), `data/listings/`, `LISTING_CANDIDATES_SQL` in `handlers/src/scoring/sql.ts` |
| EV enrichment (D-018) | `etl/scripts/enrich_ev_chargers.py` (DC-fast rules in `etl/config.py`) |
| Provider seam | `web/src/lib/provider.ts` (coalescing + mock fallback) |
| Modals | `web/src/components/ReportModal.tsx` ($399 Fuel & EV report + ConsultancyModal) |

## Known issues / remaining tail (see SPEC 2.x unchecked)
- `yarn lint` broken — ESLint 10 flat-config template issue (inherited).
- No unit tests yet (tile SQL builders, scoring maths, and now the Gi*
  formula / hotspot classes / SVM feature builder are pure and testable).
- M3 report generation must consume `cartolith.analytics_models` payloads
  (CV AUC, r values, hotspot counts) — the data is already stored.
- Analytics tiles are ~97KB at z10 over Brisbane (5 verticals per hex) —
  fine locally and edge-cached in prod; round/rescale properties if it
  ever matters.
- No DB migration tool — `db/init/*.sql` + `docker compose down -v` locally.
- TMR road names truncated at source ("Pacific Motorw…") — clean in ETL.
- Choropleth uses a linear colour ramp — quantile breaks + legend pending.
- GitHub Actions ETL workflow not yet written (D-003; needs prod DB first).
- Landing `Learn More`-era template ghosts all removed; if you find a stray
  "MooMart"/cattle reference in `handlers/src/services|clients`, it's inert
  template email code awaiting M3 cleanup.

## Gotchas (hard-won)
- **`yarn.lock` gitignored** — `touch yarn.lock` before `corepack yarn install`.
- **Overpass** returns 406 without a real `User-Agent`; primary endpoint
  rate-limits (429) — loader falls back to the kumi.systems mirror.
- **ST_MakeValid** can emit GeometryCollections → wrap with
  `ST_CollectionExtract(..., 3)` before casting to MultiPolygon.
- **pg pool must be ≥8**: one scoring request fans out ~12 queries and tile
  bursts arrive alongside; max:1 serialises past client timeouts.
- **Browser 6-connections-per-host**: first uncached page load queues the
  sites fetch behind ~16 tile fetches — why `API_TIMEOUT_MS` is 15s.
- **React StrictMode double-mount**: provider coalesces identical in-flight
  requests AND AnalyzePage guards with a monotonic request id — keep both.
- **Headless verification in the codespace**: software-GL stalls the page
  main thread (false "Sample data" readings, crashes). Use
  `--disable-dev-shm-usage --use-gl=swiftshader --enable-unsafe-swiftshader`,
  small viewports, and block basemap/tile routes when testing logic only.
- **`hello.ts` sends real SES email** — don't hit `/hello` without intent.
- **CDK synth offline** relies on pre-seeded `cdk.context.json`; template
  emails/env now come from `process.env` (empty defaults are fine — email
  client is lazy so the API boots without them).

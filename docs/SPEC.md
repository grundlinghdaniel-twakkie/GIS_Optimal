# Cartolith — Product Spec & Build Checklist
*Living document. Check items off as they ship; commit to `dev` as features
land. Last updated: 2026-07-06.*

**Companion docs:** [DECISIONS.md](DECISIONS.md) — architecture decisions and
their rationale (read before touching data/infra; D-numbers below refer to
it). [NEEDED_FROM_YOU.md](NEEDED_FROM_YOU.md) — actions only the owner can do.

## Positioning

**Cartolith** — fuel site selection intelligence for Australia.
The Placer.ai of the AU market, but focused, affordable, and built on open
Australian data (ABS Census, state traffic counts) instead of US foot-traffic
panels. First vertical: **fuel stations**. Verticals are config, not code
(D-010) — bakery/café showcased now, more sold later.

**One-liner:** *"Know where to build before you buy the land."*

| | Placer.ai | Cartolith |
|---|---|---|
| Region | US-first | Australia-first |
| Data | Mobile foot traffic panel | ABS Census + state AADT traffic + competitor mapping |
| Price | Enterprise ($$$) | Free analysis → $20 report → consulting |
| Focus | Every retail vertical | Fuel site selection, done deeply |

### Placer-parity feature tracker

What Placer sells, our equivalent, and where it lands:

| Placer feature | Cartolith equivalent | Milestone |
|---|---|---|
| Foot traffic / visits | Modelled visits estimate from AADT + turn-in benchmarks (D-007), honestly labelled | M4 |
| Trade areas | Radius rings (M2) → drive-time isochrones (M4) | M2/M4 |
| Competitive landscape | Existing fuel stations layer from OSM, competitor counts in scoring | **M2** |
| Demographics overlays | SA2 population/income choropleth vector tiles | **M2** |
| Site selection ranking | Scored candidate sites (shipped as mock in M1; real SQL scoring in M2) | **M2** |
| Available properties | "Realtime available locations" — commercial listings feed | M4 |
| Live/near-live signals | Realtime fuel prices (QLD/NSW government APIs) — a signal Placer doesn't have | M4 |
| Portfolio compare | N-site side-by-side comparison | M4 |
| Reports | $20 PDF report via Stripe | M3 |

## Brand

- **Name:** Cartolith. **Look:** dark, premium, map-first; emerald→cyan on
  near-black slate. **Voice:** confident, plain-spoken, data-literate,
  Australian spelling.

## Engineering conventions

- MapLibre GL JS via `react-map-gl/maplibre`; CARTO dark-matter basemap.
- Geocoding: Photon (komoot), AU-bbox filtered (`web/src/lib/geocode.ts`).
- All geometries SRID 4326; source records kept in `raw JSONB` for audit.
- The mock scoring engine (`web/src/lib/scoring.ts`) output type **is** the
  API contract (`web/src/lib/sites.ts`). Backend implements it; web swaps a
  provider, UI unchanged (D-006).
- Code standards: functional core / effects at edges, DRY via shared
  contracts, strict separation of concerns, no magic strings (D-009).
- Offline-first: every milestone-2 feature must run fully locally (Docker
  PostGIS, local tile service, local API) with zero cloud dependencies.
- Commit working features to `dev` as they land; keep this file's checkboxes
  current in the same commit.

---

## Milestone 1 — Marvelous front door ✅ *(shipped 2026-07-06)*

- [x] Spec + brand: Cartolith identity, docs/SPEC.md
- [x] Shared lib: `ScoredSite`/`AnalysisResult` contract types, deterministic
      seeded mock scoring engine, Photon AU geocoder client
- [x] Landing page to Placer benchmark: live pitched MapLibre hero map with
      pulsing scored sites, how-it-works, data/methodology + competitor
      comparison, pricing, CTA, footer
- [x] /analyze workspace: full-bleed map, floating panels, live AU suburb
      autocomplete → re-analysis → map re-fit, ranked list, criteria panel,
      paywall modal
- [x] Repo cleanup: template cruft removed, meta/OG/favicon, README
- [x] Verified: tsc + prod build clean, screenshot-verified E2E including live
      Parramatta geocode → score → fly-to

## Milestone 2 — Real data under the map *(next — local/offline first)*

**Goal:** the map shows real Australian layers served from local PostGIS, and
site scores come from SQL against real data. Everything runs offline; CDK
synth passes but nothing deploys. Decisions governing this milestone:
D-001…D-006.

### 2.0 Foundations
- [ ] Config modules (no magic strings, D-009): `etl/config.py` (table names,
      source URLs, SRIDs), `handlers/src/config` additions (layer registry,
      tile path), `web/src/lib/constants.ts` (API paths, tile URL template,
      layer ids)
- [ ] `data/` conventions: `data/raw/<source>/` gitignored;
      `data/MANIFEST.md` checked in — source URL, licence, retrieved date,
      refresh cadence per dataset (D-002)
- [ ] Download scripts per source (curl/python), so a fresh clone can rebuild
      the DB from nothing

### 2.1 ETL — population layer (ABS)
- [ ] SA2 boundaries: ABS ASGS Ed.3 (2021) GeoPackage (GDA2020) download
      script; **alternative documented in MANIFEST:** ABS ArcGIS FeatureServer
      (`geo.abs.gov.au/arcgis/rest/services/ASGS2021/SA2/FeatureServer`)
      GeoJSON paging for no-download loads
- [ ] Census attributes: 2021 DataPack tables (G01 population, G02 medians —
      income) joined on SA2 code
- [ ] `etl/scripts/load_abs_population.py` → upsert
      `cartolith.population_areas` (geometry simplified for tiles at load
      time; keep full-res in a sibling column if cheap)
- [ ] Start QLD-only if national blows local resources; schema stays national
- [ ] Verify: row counts, `check_db.py` extended to assert layer presence

### 2.2 ETL — existing fuel stations (competitors)
- [ ] `etl/scripts/load_fuel_stations.py`: OSM Overpass `amenity=fuel` for
      Australia → upsert `cartolith.fuel_stations` (osm_id key, name, brand,
      operator, raw JSONB) — this is our own snapshot/copy (owner requirement:
      "existing fuel stations should be somewhere")
- [ ] Refresh cadence monthly (MANIFEST); script idempotent
- [ ] Later enrichment path noted: QLD fuel-prices API station list once the
      owner registers (see NEEDED_FROM_YOU.md)

### 2.3 ETL — traffic (QLD AADT)
- [ ] `etl/scripts/load_qld_traffic.py`: QLD Transport & Main Roads "Traffic
      census for the state-declared road network" (data.qld.gov.au) → upsert
      `cartolith.traffic_counts` (site id key, AADT, year, geometry)
- [ ] NSW/VIC equivalents deferred to M4 (go-national)

### 2.4 Vector tile service (the new real layer, runs fully locally)
- [ ] Layer registry in `handlers/` config: `population`, `fuel_stations` —
      name → table, geom column, attributes, zoom range (D-004)
- [ ] `GET /tiles/{layer}/{z}/{x}/{y}.mvt` — pure SQL-builder (unit-testable)
      + thin Fastify route; ST_AsMVT/ST_TileEnvelope; proper 204 on empty,
      cache headers
- [ ] Runs locally against Docker PostGIS via `yarn dev:handlers` — demo:
      population choropleth polygons visible on the local map
- [ ] Fixture fallback when table missing/DB down (`X-Cartolith-Data:
      fixture`, D-006)

### 2.5 Web — real layers on the map
- [ ] Layer toggle UI on /analyze: population choropleth (opacity-graded),
      existing fuel stations (competitor pins/dots)
- [ ] Data-provider seam in web (D-006): tiles/API when reachable, mock +
      "sample data" badge when not
- [ ] Choropleth styling per dataviz sanity: quantile breaks, legend

### 2.6 Scoring API — real scores
- [ ] `GET /api/sites?lat&lng&radius&business` in `handlers/`: SQL scoring —
      weighted(nearest AADT, population within 1km, competitors within 500m,
      accessibility placeholder) returning the `AnalysisResult` contract
      exactly (D-009); weights from the shared business-vertical config
      (D-010); pg client via `DATABASE_URL`
- [ ] Web swaps mock → API behind the provider seam; UI untouched
- [ ] Candidate-site generation strategy v1 documented in code: grid/road-snap
      points within radius (listings integration is M4)

### 2.7 Infra readiness (no deploy)
- [ ] CDK: tile + API routes wired into existing API Gateway/Lambda constructs;
      CloudFront cache behavior for `/tiles/*` (long TTL); `DATABASE_URL` as
      env/secret placeholder
- [ ] **`yarn build:stack` (synth) passes** with placeholder domain
- [ ] GitHub Actions workflow files for ETL cron written but disabled/manual
      dispatch until prod DB exists (D-003)

### 2.8 Housekeeping
- [ ] DB migrations tool (dbmate or node-pg-migrate) once schema settles
- [ ] Unit tests: SQL builders, scoring weights, tile registry
- [ ] Update this file's checkboxes + MANIFEST as each lands; commit to `dev`

## Milestone 3 — Deploy & monetise *(cheap, then paid)*

**Goal:** live site on a real domain at near-zero idle cost; $20 report
purchasable. Owner prerequisites in NEEDED_FROM_YOU.md gate this milestone.

- [ ] Neon project (free tier, PostGIS) as prod DB (D-005); run ETL against it
      via GitHub Actions manual dispatch, then enable cron (D-003)
- [ ] Domain purchased + Route53 zone; replace placeholder in
      `infrastructure/environment.ts`
- [ ] Deploy CDK stack: S3+CloudFront web, Lambda API/tiles, secrets wired;
      smoke-test tiles + scoring in prod
- [ ] Cost guardrails: AWS budget alarm, CloudFront cache-hit monitoring;
      target < AU$5/mo idle (S3 pennies + Route53 US$0.50 + Lambda/CF free
      tiers + Neon $0)
- [ ] Stripe step 1: Payment Link for $20 report, email delivery (D-008)
- [ ] PDF report generation (server-side; puppeteer-core or react-pdf — decide
      in DECISIONS.md when started)
- [ ] Stripe step 2: Checkout + webhook → in-app unlock
- [ ] Analytics: Plausible or PostHog free tier
- [ ] Remove/repurpose template DynamoDB + SES `hello.ts` footguns

## Milestone 4 — Moat *(Placer-parity and beyond, one feature at a time)*

- [ ] **Realtime fuel prices layer** — QLD fuel-prices API (token via owner
      signup), NSW FuelCheck next; live price pins on competitor stations — a
      signal Placer doesn't offer
- [ ] **Modelled visits estimate** (the Placer "visitors" answer, D-007):
      AADT × turn-in benchmarks × catchment adjustment; shown per site with
      "modelled estimate" label; benchmarks in vertical config (D-010)
- [ ] **Realtime available locations** — commercial listings ingestion
      (CSV importer first; Domain Commercial API pending ToS — owner
      decision); listings become scoreable candidate sites with an
      "on market" badge
- [ ] Drive-time isochrones (OSRM/Valhalla self-host vs API — decide in
      DECISIONS.md) replacing radius circles
- [ ] Portfolio compare: N sites side-by-side
- [ ] Accounts + saved analyses (Clerk), gated report history
- [ ] Go national: NSW/VIC AADT ETL, full-AU population load
- [ ] Verticals showcase: bakery/café live on the dropdown with tuned weights
      (D-010); pricing page "your industry, custom-modelled" enterprise hook
- [ ] Fuel-specific layers: highway ramps, truck routes, EV-charging gap
      analysis

---

## Data sources (verified 2026-07-06)

| Dataset | Source | Access | Used for |
|---|---|---|---|
| SA2 boundaries (ASGS Ed.3 2021) | ABS digital boundary files / `geo.abs.gov.au` FeatureServer | Open download (GeoPackage) or ArcGIS REST GeoJSON | Population layer, catchments |
| Census 2021 G01/G02 | ABS Census DataPacks | Open download (CSV per SA2) | Population, median income |
| QLD AADT | data.qld.gov.au "Traffic census, state-declared road network" | Open (CSV/GeoJSON) | Traffic criterion |
| Existing fuel stations | OSM Overpass `amenity=fuel` | Open (ODbL, attribute OSM) | Competitor layer + scoring |
| QLD realtime fuel prices | fuelpricesqld.com.au API | Free signup, token — **owner action** | M4 realtime layer |
| NSW realtime fuel prices | NSW FuelCheck API (api.nsw.gov.au) | Free signup, key — **owner action** | M4, go-national |
| Commercial listings | No open feed; CSV import first, Domain API pending ToS | Owner decision | M4 available locations |

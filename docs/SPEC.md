# Cartolith — Product Spec & Build Checklist
*Living document. Check items off as they ship; commit to `dev` as features
land. Last updated: 2026-07-06.*

**Companion docs:** [DECISIONS.md](DECISIONS.md) — architecture decisions and
their rationale (read before touching data/infra; D-numbers below refer to
it). [NEEDED_FROM_YOU.md](NEEDED_FROM_YOU.md) — actions only the owner can do.

## Positioning

**Cartolith** — site selection intelligence for Australia.
The Placer.ai of the AU market, but focused, affordable, and built on open
Australian data (ABS Census, state traffic counts) instead of US foot-traffic
panels. **The product is Fuel & EV charging site selection** (D-016 —
supersedes the takeaway-hero framing below): free GIS preview, $399/suburb
comprehensive report, consultancy for every other vertical. Historical
framing: hero self-serve vertical was **Takeaway** (D-011 — the eatery segment
our AADT data genuinely predicts); café and restaurant alongside. **Fuel &
EV charging** are the $99 specialist tier and consulting flagship (D-012 —
EV placement in Australia is a corridor/gap problem, exactly what AADT
measures). Verticals are config, not code (D-010).

**One-liner:** *"Know where to build before you buy the land."*

| | Placer.ai | Cartolith |
|---|---|---|
| Region | US-first | Australia-first |
| Data | Mobile foot traffic panel | ABS Census + state AADT traffic + competitor mapping |
| Price | Enterprise ($$$) | Free GIS preview → $399 Fuel & EV suburb report → consultancy for other verticals (D-016) |
| Focus | Every retail vertical | Fuel site selection, done deeply |
| Method | Foot-traffic panel (black box) | Published spatial statistics — Getis-Ord Gi*, Pearson correlation, SVM suitability — working shown (D-013) |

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
| Reports | $399 Fuel & EV comprehensive suburb GIS report via Stripe (D-016) | M3 |
| Site-suitability modelling | Gi* hotspots + SVM suitability surfaces (D-013) | **M2.5** |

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

## Milestone 2 — Real data under the map *(core shipped 2026-07-07)*

**Goal:** the map shows real Australian layers served from local PostGIS, and
site scores come from SQL against real data. Everything runs offline; CDK
synth passes but nothing deploys. Decisions governing this milestone:
D-001…D-006, D-011. Current ingest scope: **QLD** (schema national; other
states = re-run loaders, M4).

### 2.0 Foundations ✅
- [x] Config modules (D-009): `etl/config.py`, `handlers/src/config` (tile
      constants, API paths), `web/src/lib/constants.ts`
- [x] `data/raw/<source>/` gitignored; `data/MANIFEST.md` with source,
      licence, cadence per dataset (D-002)
- [x] Loaders self-download and cache raw files — fresh clone rebuilds the DB
      from nothing

### 2.1 ETL — population layer (ABS) ✅
- [x] SA2 boundaries via ABS ArcGIS FeatureServer (paged GeoJSON,
      server-side generalised ~50m); GeoPackage alternative in MANIFEST
- [x] Census 2021 DataPack G01 (population) + G02 (median weekly personal
      income) joined on SA2 code
- [x] `load_abs_population.py` → 546 QLD SA2s, 5.14M total population
      (matches ABS QLD 2021 ✓)

### 2.2 ETL — competitor POIs ✅
- [x] `load_osm_pois.py` (Overpass + mirror fallback) → `cartolith.pois`:
      2,949 restaurants, 2,678 cafés, 2,433 fast food, **1,720 fuel
      stations** (our own snapshot — owner requirement), QLD
- [x] Monthly cadence in MANIFEST; delete cache file to force refetch
- [x] QLD fuel-prices API noted as future enrichment (owner signup)

### 2.3 ETL — traffic (QLD AADT) ✅
- [x] `load_qld_traffic.py`: TMR road location & traffic CSV (points every
      10m, sampled to 1/500m) → 70,760 AADT points, max 92k veh/day
- [ ] NSW/VIC equivalents deferred to M4 (go-national)

### 2.4 Vector tile service ✅ (fully local)
- [x] Layer registry: `population`, `pois`, `traffic` (D-004)
- [x] `GET /tiles/{layer}/{z}/{x}/{y}` — pure SQL builder + thin Fastify
      route; ST_AsMVT/ST_TileEnvelope; 204 on empty; long-TTL cache headers
- [x] Runs against Docker PostGIS in the same local Fastify server
      (`yarn dev` in handlers/, port 3000); population choropleth verified
      on the local map
- [x] Degrades to 204 + `x-cartolith-data: unavailable` when DB down (D-006)

### 2.5 Web — real layers on the map ✅
- [x] Layer toggles on /analyze: population choropleth + competitor dots
      (filtered to the selected vertical's category)
- [x] Provider seam (D-006): live API → coalesced in-flight requests →
      offline mock fallback; **Live data / Sample data badge** in the top bar
- [x] Required attribution (OSM/ABS/TMR) on the map
- [ ] Choropleth upgrade: quantile breaks + gradient legend (currently linear
      interpolation ramp)

### 2.6 Scoring API — real scores ✅
- [x] `GET /sites?lat&lng&radius_km&business`: candidates = highest-AADT road
      points within radius (800m spacing); SQL metrics per site —
      density-apportioned population within 1km, competitors within 500m by
      vertical category, road-count accessibility; returns `AnalysisResult`
      contract exactly
- [x] Vertical weights registry server-side (takeaway/cafe/restaurant/fuel/ev,
      D-010/D-011/D-012); web mock mirrors shape; EV competitor category =
      OSM charging stations (236 in QLD)
- [x] Web consumes API through the provider seam; verified live end-to-end
      (Brisbane qsr: Pacific Motorway sites, real AADT/population/competitors)
- [x] Candidate strategy documented in code; listings integration is M4

### 2.7 Infra readiness (no deploy)
- [x] CloudFront `/api/tiles/*` cached behavior (1-day default TTL) ahead of
      uncached `/api/*`; `DATABASE_URL` env on the fastify Lambda
- [x] **`yarn build:stack` (synth) passes offline** (hosted-zone lookups
      pre-seeded in `cdk.context.json`; template verified)
- [ ] GitHub Actions ETL workflow (manual dispatch until prod DB exists,
      D-003)

### 2.8 Housekeeping (remaining)
- [ ] DB migrations tool (dbmate or node-pg-migrate) once schema settles
- [ ] Unit tests: tile SQL builders, scoring maths, vertical weights
- [ ] Truncated TMR road names ("Pacific Motorw…") — clean description field
      in ETL

### 2.10 Spatial analytics engine — "M2.5" *(owner-directed, shipped 2026-07-09)*

**Goal:** the scores rest on named, published GIS methods — Getis-Ord Gi*
hotspot analysis, Pearson correlation, SVM suitability modelling — computed
over real data, shown on the map, and sold as the $299/$399 comprehensive
report (D-013 architecture, D-014 pricing). Fully local like everything else.

- [x] `db/init/003_analytics.sql`: `grid_cells` (~1km hex analysis grid +
      per-cell features), `grid_analytics` (per-vertical Gi* z/p/class +
      SVM suitability), `analytics_models` (CV metrics, correlations),
      `analytics_cells` view for tiles. Script self-applies the DDL so live
      DBs don't need a fresh volume
- [x] `etl/scripts/compute_analytics.py`: hex grid over the traffic/POI
      footprint (25,265 cells QLD); SQL feature aggregation (AADT,
      road sections, density-apportioned population, income, POI counts);
      Gi* (numpy, KNN-8 weights, 90/95/99% classes); per-vertical RBF-SVM
      with Platt calibration + 5-fold CV AUC (0.94–0.98 at first run);
      Pearson matrix (36 pairs) — all rebuilt idempotently per run
- [x] `etl/scripts/run_all.py`: one-command full pipeline (check → 3 loaders
      → analytics) — the future GitHub Actions workflow body (D-003)
- [x] Tile layer `analytics` (registry-driven, D-004): hex surfaces with
      `business`/`gi_z`/`hotspot_class`/`suitability` properties
- [x] Scoring API: `SITE_METRICS_SQL` LEFT-joins the containing cell;
      `ScoredSite.model` (optional) carries `suitability`, `hotspotZ`,
      `hotspotClass` — contract mirrored in web types + offline mock
- [x] Web: analysis surfaces on the map — **Opportunity** (flagship, D-015:
      suitability discounted by same-category presence; default ON, sparse
      "build here" hexes) + **Gi* Hotspots** (market structure, z-range
      ramp), mutually exclusive radio chips with legends; spatial-statistics
      block in the site detail panel; methodology copy in report modal /
      landing / pricing. Screenshot-verified in-browser
- [x] Landing polish to Placer benchmark: statistics-led hero (model chips
      on the product card, hard-number trust row), **Methodology section**
      (#method — Gi*/SVM/Pearson cards + data stats strip), Method nav
      link, Opportunity-layer CTA copy; figures from `DATA_STATS` constants
- [x] Pricing reframe (D-014): free GIS preview → $299 comprehensive suburb
      report → $399 Fuel & EV specialist report, via `PRICES` only
- [ ] Report generation consumes `analytics_models` payloads (AUC, r values,
      hotspot counts) — lands with the M3 PDF work
- [ ] Unit tests: Gi* formula against a hand-computed fixture, hotspot
      classes, SVM feature builder (leakage guard)

### 2.11 Fuel & EV pivot — "M2.6" *(owner-directed, shipped 2026-07-09)*

**Goal:** Fuel & EV site selection IS the product (D-016); optimal sites are
on-market listings (D-017); the engine gains OLS and charger-market depth
(D-018). Other verticals become consultancy painted doors.

- [x] Product pivot: EV (default) + Fuel unlocked and first in the dropdown;
      takeaway/café/restaurant greyed "Consultancy" doors → ConsultancyModal
      → /contact; single report price **$399/suburb** via `PRICES`
- [x] Listings pipeline: `db/init/004_fuel_ev.sql` (+url/status),
      `load_listings.py` (CSV drop folder + Domain commercial API client
      gated on `DOMAIN_API_KEY`), 12-site sample seed (flagged `sample`)
- [x] Listings-as-candidates: `LISTING_CANDIDATES_SQL` leads the `/sites`
      shortlist (traffic from nearest counted road ≤1.2km); corridor points
      fill remaining slots; `ScoredSite.listing` contract in API + web +
      mock; gold "On market" badges, marker rings, detail-panel listing box
- [x] OLS regression per vertical: coefficients/SE/t/p, standardised betas,
      R²/adj-R² in `analytics_models` (EV R²=0.166 — the first-mover stat)
- [x] EV charger depth: `enrich_ev_chargers.py` DC-fast vs AC destination
      from stored OSM tags (121/16/99 of 236); `grid_cells.n_dc_fast`;
      correlation matrix extended
- [x] Map crispness: active-surface pill (animated, names the layer on
      switch), emerald outlines on build-ready opportunity cells, analysis
      chips disabled with explanation outside QLD coverage (sample data)
- [x] Landing refocus: fuel/EV hero + EV product card, 4-method Methodology
      (adds OLS), pricing tiers Free / **$399 Fuel & EV report** /
      Consultancy (custom), features & comparison copy
- [x] Interactive analysis (D-019): listing sale/lease/rent advertised in
      site popups (chip + price/area + link); clickable hex cells with a
      statistics popup (opportunity, SVM, Gi* z/class, competitors,
      residents, AADT); one "Other business types" consultancy entry
      replacing the three food verticals; **live scoring-priority sliders**
      re-ranking sites and map markers client-side
- [ ] Owner: Domain API key (free developer signup) → live listings feed
      (NEEDED_FROM_YOU); agent-referral links once live
- [ ] Grid hosting-capacity layer (Energex/Ergon) — next EV data moat (M4)

## Milestone 3 — Deploy & monetise *(cheap, then paid)*

**Goal:** live site on a real domain at near-zero idle cost; the $399
Fuel & EV comprehensive GIS report purchasable (D-016). Owner
prerequisites in NEEDED_FROM_YOU.md gate this milestone.

- [ ] Neon project (free tier, PostGIS) as prod DB (D-005); run ETL against it
      via GitHub Actions manual dispatch, then enable cron (D-003)
- [ ] Domain purchased + Route53 zone; replace placeholder in
      `infrastructure/environment.ts`
- [ ] Deploy CDK stack: S3+CloudFront web, Lambda API/tiles, secrets wired;
      smoke-test tiles + scoring in prod
- [ ] Cost guardrails: AWS budget alarm, CloudFront cache-hit monitoring;
      target < AU$5/mo idle (S3 pennies + Route53 US$0.50 + Lambda/CF free
      tiers + Neon $0)
- [ ] Stripe step 1: Payment Link for the $399 Fuel & EV report, email delivery (D-008/D-016)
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
| Competitor POIs (fast food, café, restaurant, fuel, EV chargers) | OSM Overpass `amenity=fast_food\|cafe\|restaurant\|fuel\|charging_station` | Open (ODbL, attribute OSM) | Competitor layers + scoring, EV gap analysis |
| QLD realtime fuel prices | fuelpricesqld.com.au API | Free signup, token — **owner action** | M4 realtime layer |
| NSW realtime fuel prices | NSW FuelCheck API (api.nsw.gov.au) | Free signup, key — **owner action** | M4, go-national |
| Commercial listings | No open feed; CSV import first, Domain API pending ToS | Owner decision | M4 available locations |

### 2.9 Pre-M3 polish *(owner-directed, shipped 2026-07-07)*
- [x] Verticals: "Takeaway" (hero), Café, Restaurant self-serve; **Fuel & EV
      locked** in the dropdown (grey + lock + $99 pill) opening the specialist
      modal (D-012)
- [x] **EV charging vertical**: OSM charging stations ingested (236 QLD),
      gap-analysis weights, competitor layer support
- [x] Pricing: $39 report / $99 Fuel & EV everywhere via `PRICES` constants
- [x] Polished modals: report modal showcases free vs locked criteria bars;
      specialist modal with consult path
- [x] Locked pro layers (Traffic, Income) showcased in the layers row
- [x] Map controls: basemap switcher (Dark/Light/Streets), fullscreen
- [x] Landing polish: floating live product card on hero, verticals strip,
      "before you sign." headline

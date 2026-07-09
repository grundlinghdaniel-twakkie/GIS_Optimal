# Architecture Decisions — Cartolith
*Decision record for data, infra and code standards. Written 2026-07-06 so any
future contributor (human or AI) executes rather than re-derives. Read this
before touching data or infra. Companion docs: [SPEC.md](SPEC.md) (what to
build, in order), [NEEDED_FROM_YOU.md](NEEDED_FROM_YOU.md) (owner actions).*

Format: each decision states the choice, the why, and what was rejected.
Change a decision by editing it here and noting the date — not by silently
diverging in code.

---

## D-001 — Canonical data store: PostGIS everywhere

**Choice:** One PostGIS schema (`cartolith`) is the single source of truth for
all spatial data. Locally it runs in Docker (`docker-compose.yml`, already in
place). In production it will be a hosted Postgres with PostGIS (see D-005).
Identical schema, identical queries; only `DATABASE_URL` changes.

**Why:** Every downstream need — scoring queries (ST_DWithin, KNN), vector
tiles (ST_AsMVT), future isochrone joins — is a PostGIS query. One store means
ETL writes once and every consumer reads the same tables. Offline-first falls
out naturally: the full stack must run against local Docker with zero cloud
dependencies before anything deploys.

**Rejected:**
- *DynamoDB for spatial data* — no real spatial queries; the template's
  DynamoDB construct stays unused for spatial work (remove or repurpose later).
- *Flat GeoJSON files served to the client* — fine for toys; dies at national
  SA2 scale (100MB+ payloads) and can't score.

## D-002 — Raw data layout: reproducible, file-first ETL

**Choice:** Source datasets are downloaded to `data/raw/<source>/` (gitignored)
by checked-in download scripts. A checked-in `data/MANIFEST.md` records every
source: URL, licence, retrieval date, refresh cadence. ETL scripts read only
from `data/raw/` or a documented API, transform, and **upsert** into PostGIS
keyed on the source's stable ID. Re-running any ETL script is always safe.

**Why:** The repo can rebuild the entire database from nothing:
`download → load → done`. No hand-curated database state anyone is afraid to
drop. `docker compose down -v` stays a non-event. Keep source records in a
`raw JSONB` column where practical, for audit (existing convention).

**Rejected:** committing data files to git (bloat; ABS GeoPackages are
100MB+), and hand-loading via GUI tools (unreproducible).

## D-003 — ETL orchestration: idempotent scripts + GitHub Actions cron

**Choice:** ETL stays plain, idempotent Python scripts in `etl/scripts/`, one
per dataset, runnable locally with a `.env`. Scheduled refresh in production is
a **GitHub Actions workflow on cron** that runs the same scripts against the
hosted `DATABASE_URL` (repo secret). Cadence per dataset is recorded in
`data/MANIFEST.md` (Census: ~never; AADT: yearly; OSM fuel stations: monthly).

**Why:** Our datasets change rarely and pipelines have no fan-out or
inter-step dependencies — the defining use cases for Step Functions are
absent. GitHub Actions is free at this volume, has logs/retries/manual
dispatch built in, requires zero AWS infrastructure, and runs the *identical*
scripts a developer runs locally.

**Rejected:**
- *AWS Step Functions* — orchestration ceremony with nothing to orchestrate.
  Revisit only if a pipeline grows real DAG dependencies.
- *EventBridge → Lambda ETL* — geopandas/GDAL dependencies are painful in
  Lambda (container images, 250MB layers) for no benefit at our cadence.
- *Airflow/Dagster* — a service to babysit; wildly out of proportion.

## D-004 — Serving spatial layers: Lambda vector-tile service (ST_AsMVT), CloudFront-cached

**Choice:** A single tile endpoint `GET /tiles/{layer}/{z}/{x}/{y}.mvt`
implemented as a pure handler that runs SQL `ST_AsMVT` against PostGIS.
Locally it mounts in the existing Fastify dev server against Docker PostGIS —
**fully offline**. In production the same handler runs in the existing Lambda
behind API Gateway, with CloudFront caching tiles at long TTLs. Layers are
declared in one registry (name → table, geometry column, attributes, min/max
zoom, simplification) — adding a layer is registry data, not a new route.
First layer: `population` (SA2 polygons + census attributes). Second:
`fuel_stations` (points).

**Why:** The data already lives in PostGIS (D-001), so dynamic MVT is the
shortest path from ETL to pixels and stays in lock-step with the database —
no bake step to forget. CloudFront absorbs cost: these layers change monthly
at most, so cache hit rates approach 100% and Lambda/DB invocations round to
zero. MapLibre consumes MVT natively.

**Rejected (for now, revisit if cost or cold-start bites):**
- *Pre-baked PMTiles on S3 (tippecanoe)* — genuinely the cheapest possible
  serving (zero compute) and the designated escape hatch for immutable layers.
  Not first choice because it adds a bake-and-upload step per data refresh and
  a second source of truth. Documented here so the future optimization is a
  known move, not a rethink.
- *Dedicated tile server (pg_tileserv/martin on ECS)* — an always-on container
  to pay for and patch; conflicts with scale-to-zero economics.

## D-005 — Production database hosting: Neon free tier

**Choice:** Neon serverless Postgres (ap-southeast-1 or closest region),
PostGIS enabled — supported on the free plan: 0.5GB storage, 100 compute-hours
per project/month, scale-to-zero. Lambda connects through Neon's pooled
connection string. Simplified geometries keep national SA2 + fuel stations +
QLD AADT comfortably under 0.5GB.

**Why:** $0 at MVP traffic, real PostGIS, and scale-to-zero matches the
CloudFront-cached tile design (D-004): the DB sleeps unless a cache miss or a
scoring query lands. Upgrade path (Launch plan) is a knob, not a migration.

**Rejected:**
- *RDS Postgres* — ~AU$25+/mo idle. Violates the minimal-cost constraint
  before the product earns a dollar.
- *Supabase* — perfectly acceptable fallback (free tier, PostGIS); Neon wins
  on scale-to-zero economics and pure-Postgres focus. If Neon disappoints,
  Supabase is the swap.
- *Postgres in the codespace exposed to Lambda* — not a production posture.

## D-006 — Mock-fallback policy: every consumer degrades gracefully

**Choice:** Data access goes through provider seams with an explicit fallback
chain, at both tiers:
- **Web:** a data-provider module tries the API; on unreachable/empty it falls
  back to the deterministic client mock (`web/src/lib/scoring.ts`) and the UI
  shows a subtle "sample data" badge. Map layers degrade by hiding, never by
  breaking the map.
- **API:** scoring and tile routes detect missing tables/empty DB and serve
  seeded fixture responses with an `X-Cartolith-Data: fixture` header.

**Why:** The demo must never white-screen — not offline, not mid-ETL, not
when Neon is asleep and cold. The mock engine's output type *is* the API
contract (`web/src/lib/sites.ts`), which is what makes silent substitution
possible. This also keeps `yarn dev:web` useful with no backend running.

**Rejected:** hard failures with error states as the primary path (fine for
internal tools; this is a sales surface).

## D-007 — "Visitors" metric: modelled proxy, honestly labelled

**Choice:** Placer.ai's headline metric is foot traffic from a phone-location
panel we do not have and will not buy at MVP. Our equivalent is a **modelled
visits estimate**: nearest-AADT × industry turn-in-rate benchmarks, adjusted
by population within catchment and competitor count. Always labelled
"modelled estimate" in UI and reports — never presented as measured footfall.

**Why:** Honest, defensible with open data, and specific to fuel (drive-by
capture is *the* fuel metric; foot-traffic panels are actually a poor fit for
servos). Credibility is our differentiator against black-box panels (see
landing page data section).

**Rejected:** buying a location-data panel (cost, privacy posture, AU coverage
is weak anyway); scraping Google popular-times (ToS violation).

## D-008 — Payments: Stripe, Payment Links first

**Choice:** When monetisation lands (Milestone 3): start with a **Stripe
Payment Link** for the $20 report (zero backend code, report delivered by
email) → then Stripe Checkout + webhook → report unlock in-app. Product/price
IDs and keys live in config/secrets, never inline (D-009).

**Why:** Payment Links validate willingness-to-pay with an afternoon of work.
Checkout+webhook is the durable integration once there's a signal. Owner
action required first (Stripe account + ABN — see NEEDED_FROM_YOU.md).

## D-009 — Code standards

- **Functional style:** pure functions for transforms/scoring; side effects
  (fetch, DB, IO) at the edges. The scoring engine and tile SQL builders are
  pure and unit-testable.
- **DRY via shared contracts:** types in `web/src/lib/sites.ts` define the
  API contract; the future `handlers/` scoring route implements *that* type.
  One definition of `ScoredSite`, one weights table, one score-color scale.
- **Separation of concerns:** `etl/` produces tables; `handlers/` reads tables
  and serves HTTP; `web/` consumes HTTP with a mock fallback. No layer reaches
  around another (web never queries Postgres).
- **No magic strings:** layer names, table names, source URLs, tier prices,
  API paths live in dedicated config/constants modules per package
  (`etl/config.py`, `handlers/src/config`, `web/src/lib/constants.ts` as they
  land). A string that appears twice becomes a constant.

## D-010 — Business verticals are config, not code

**Choice:** Business types (fuel first; bakery/café showcased; more sold
later) are entries in one config: label, icon, criteria weights, benchmark
constants, required layers. The scoring engine, UI dropdown and future API all
read that config. Adding a paid vertical = adding a config entry + (maybe) a
dataset, zero engine changes. The weights table in `web/src/lib/scoring.ts`
is the seed of this registry.

**Why:** "Fuel is just the start" (owner). Verticals as data keeps the moat
scalable and lets us sell new verticals without destabilising fuel.

## D-011 — Hero vertical: QSR & takeaway; fuel goes enterprise *(2026-07-07, owner-approved)*

**Choice:** The self-serve product leads with **QSR & takeaway** (drive-through
and roadside food) — default in the business dropdown, the landing narrative,
and the first tuned scoring model. **Café** and **Restaurant** stay in the
dropdown with honestly-tuned weights. **Fuel** remains first-class and becomes
the *enterprise/consulting* flagship. Platform stays generic per D-010.

**Why:** Optimality = (market size) × (how well OUR data predicts the
vertical). Australia has ~55,700 cafés/restaurants (FY2024, from ~41,570 in
2017) — thousands of SMB/franchisee site decisions a year matching a
$20-report price point. But cafés cluster in CBDs where *foot* traffic rules,
and we have no foot-traffic panel — our model would be weakest exactly where
that demand concentrates. QSR/takeaway is the eatery segment where **vehicle
traffic (AADT — our strongest open dataset) is genuinely predictive**
(drive-through capture), backed by resident density and competitor counts we
also have. Fuel has perfect data fit but ~7,000 stations and a handful of
corporate buyers — a consulting upsell, not a funnel. Placer.ai's own demo
profile is QSR/retail; leading with QSR maximises the "Placer for Australia"
recognition.

**Consequences:** business-vertical config becomes `qsr` (default) / `cafe` /
`restaurant` / `fuel`, each with its own weights; OSM competitor ETL ingests
`amenity=fast_food|cafe|restaurant|fuel`; landing copy genericises to "your
next site" with QSR-first examples and fuel as the enterprise proof point;
childcare and gyms noted as future census-friendly verticals (config-only
additions).

## D-012 — Pricing & premium verticals: $39 self-serve, $99 Fuel & EV *(2026-07-07, owner decision)*

**Choice:** Three tiers. **Free analysis** (takeaway/café/restaurant):
unlimited searches, composite scores, population + competitor layers.
**Full report — $39 AUD** per analysis: full criteria breakdown, revenue
potential, traffic & income layers, competitor gap analysis, PDF.
**Fuel & EV — $99 AUD**: these verticals are locked in the free tool
(greyed with lock + price in the dropdown); $99 buys full tool access and
specialist reports, with a parallel consult-with-us path for network and
portfolio projects — this is the consulting funnel.

**EV charging is a first-class vertical:** Australia's scale makes charger
placement a corridor problem — exactly what our AADT data measures. Scoring
weights: traffic 0.4 (corridor capture), competition 0.35 (gap analysis —
fewer existing chargers justifies the build), population 0.15, access 0.1.
Competitor category: OSM `amenity=charging_station` (236 in QLD at ingest —
the sparsity is the sales story). Supersedes the $20 price in D-008/D-011.

**Enforcement note:** premium gating is UI-only until Stripe + accounts land
(M3); the API still serves fuel/ev requests. Acceptable pre-revenue; noted so
nobody mistakes it for a security boundary.

**All prices live in `web/src/lib/constants.ts` (`PRICES`)** — no other file
may hard-code a price (D-009).

## D-013 — Spatial analytics engine: precomputed Gi*, Pearson & SVM in ETL *(2026-07-09, owner-directed)*

**Choice:** the statistical layers behind the comprehensive GIS report are
**precomputed in the Python ETL** (`etl/scripts/compute_analytics.py`) and
stored as plain PostGIS rows — never computed in the API Lambda. The engine
produces, per ~1km hexagonal analysis cell (ST_HexagonGrid, EPSG:3857, over
the road-network + POI footprint):

1. **Getis-Ord Gi\*** hotspot/coldspot z-scores of existing-competitor
   clustering per vertical (Getis & Ord 1992; Ord & Getis 1995), binary
   k=8-nearest-neighbour weights including self, classified into
   ArcGIS-style 90/95/99% confidence classes. Implemented directly from the
   published formula in numpy (transparent, unit-testable — no PySAL
   dependency risk).
2. **SVM suitability**: an RBF-kernel Support Vector Machine per vertical,
   trained on presence/absence of that vertical's POIs. Features: log
   traffic, log population, median income, road-section density, log
   surrounding commercial activity (target category excluded — no label
   leakage). Platt-calibrated probabilities (`CalibratedClassifierCV`),
   5-fold cross-validated ROC-AUC stored with every model
   (`cartolith.analytics_models`) so report copy can state performance
   honestly (D-007 posture). At first run: AUC 0.94–0.98 across verticals.
3. **Pearson correlation matrix** over all cell features (+ per-feature
   point-biserial r against each vertical's presence label) with two-tailed
   p-values — the correlation evidence printed in the report.

**Why ETL-side:** sklearn/scipy stay out of the Lambda bundle (consistent
with D-003's no-GDAL-in-Lambda reasoning); results are cheap rows served by
the existing tile registry (`analytics` layer — one layer, five verticals,
client filters on the `business` property exactly like `pois.category`) and
one extra LEFT-JOINed CTE in `SITE_METRICS_SQL`. Scoring stays fast and the
free tool gets the hotspot/suitability surfaces as showcase layers.

**Grid honesty:** cells exist only where traffic counts or POIs exist — the
analysis field is the state-declared road network and commercial footprint,
and report copy must say so. Derived data is fully rebuilt every run (no
stale rows). The composite heuristic score (D-011 weights) is unchanged;
model outputs ship alongside it in the contract (`ScoredSite.model`,
optional) rather than silently re-ranking sites — blending is an M4
decision once the visits model (D-007) lands.

## D-014 — Enterprise report pricing: $299 comprehensive / $399 Fuel & EV *(2026-07-09, owner decision)*

**Choice:** reframe from impulse pricing to Placer-style enterprise-report
pricing. **Free GIS preview**: unlimited searches, composite scores, all map
layers including Gi* hotspots and SVM suitability (the wow is free — the
working is not). **Comprehensive suburb GIS report — $299 AUD** per suburb:
full spatial-statistics working (hotspot mapping, suitability surface,
correlation analysis, every candidate site, methodology + data provenance
appendix, board-ready PDF). **Fuel & EV specialist report — $399 AUD**:
the same, tuned to fuel/EV site drivers with corridor gap analysis;
consulting path unchanged (D-012 funnel).

**Why:** a $39 price signals a toy; the buyer of a site decision is
spending $0.5–5M on the site. Placer sells this at enterprise contract
prices — $299/$399 per suburb is simultaneously credible and 100× cheaper.
The D-013 statistical engine is what makes the price defensible: named,
published methods with stated model performance, not vibes. Supersedes
D-012's $39/$99 figures; everything else in D-012 (locked verticals,
UI-only gating until M3, consult path) stands. Prices still live only in
`PRICES` (`web/src/lib/constants.ts`).

## D-015 — Opportunity is the flagship map surface; analysis surfaces are mutually exclusive *(2026-07-09, owner delegated the call)*

**Problem found in review (screenshot-verified):** the two D-013 surfaces as
first shipped were unreadable and indistinguishable. Metro Gi* z-scores run
to ~90, so a colour ramp capped at the 2.576 significance break saturated
every urban cell into one red blanket; the SVM suitability ramp likewise
painted a near-uniform green blanket; and because both toggles could stack,
the later-drawn fill simply hid the other — toggling appeared to do nothing.

**Choice, three parts:**

1. **The flagship surface is `opportunity` = suitability / (1 + same-category
   POIs in the cell)** — SVM-modelled suitability *discounted by existing
   same-category presence*: "modelled suitable, currently unserved".
   Computed in the `analytics_cells` view (no ETL rerun needed; the
   competitor-count CASE mirrors `COMPETITOR_CATEGORY`). Only ~6% of cells
   clear 0.5, so it renders as sparse emerald "build here" hexes that
   visibly avoid competitor clusters — the product answer on one layer, and
   the free tool's wow. **Default ON** on /analyze; the population
   choropleth defaults OFF so the surface isn't muddied (both one tap away).
2. **Gi\* hotspots stay as the secondary "market structure" view**, with a
   ramp spanning the real z range (stops out to z≈45) so CBD cores grade
   into suburban edges instead of blanketing — blue = significant cold spot
   (gap), red = established cluster.
3. **The two surfaces are mutually exclusive** (radio-style chips; tap the
   active one to turn it off) — stacked translucent hex fills can only hide
   each other.

The raw suitability number still ships per site (`ScoredSite.model`) and in
the report; opportunity is a *view-layer derivation*, deliberately simple
enough to print: "suitability discounted by competitors already in the
cell". For agglomeration verticals (restaurants benefit from clustering)
the report should present hot+suitable cells as a valid alternative read —
copy nuance for M3, not a formula change.

## D-016 — Product pivot: Fuel & EV are the product; every other vertical is a consultancy door *(2026-07-09, owner decision)*

**Choice:** the self-serve product is **fuel station and EV charging site
selection** — the two verticals our AADT-centric data genuinely predicts and
where a $399 report is cheap against the capex. Fuel & EV are **unlocked**
in the free tool (default vertical: EV) with one report price:
**$399 AUD/suburb for the comprehensive GIS report, both verticals** ("same
costing"). Takeaway/café/restaurant flip to **painted doors**: greyed in the
dropdown with a "Consultancy" pill opening `ConsultancyModal` — a
professional contact-us engagement running the same statistical engine with
custom-modelled criteria. This inverts D-011/D-012's takeaway-hero framing
and replaces D-014's $299/$399 split with a single $399 price; the
consultancy funnel from D-012 remains the third tier (custom pricing).
`PRICES` in `web/src/lib/constants.ts` stays the only price source;
`BusinessOption.premium` became `tier: 'core' | 'consult'`.

## D-017 — On-market listings are candidate sites *(2026-07-09, owner-directed)*

**Choice:** optimal locations should be places you can actually acquire.
`cartolith.lease_listings` (schema since day one, now + `url`/`status`) is
populated by `etl/scripts/load_listings.py` from two sources: **(a)** a CSV
drop folder `data/listings/*.csv` (documented columns; ships with
`sample_qld_commercial.csv`, 12 clearly-flagged `source='sample'` demo
sites), and **(b)** the **Domain Agents & Listings API** —
`POST https://api.domain.com.au/v1/listings/commercial/_search` (endpoint
verified 2026-07-09) — which runs only when `DOMAIN_API_KEY` is set (free
developer signup, **owner action** in NEEDED_FROM_YOU.md; also the future
agent-referral/commission hook Gaz flagged). `/sites` now runs
`LISTING_CANDIDATES_SQL` first — active listings in radius, traffic from the
nearest counted road within 1.2 km — and corridor points fill the remaining
slots. Listings carry a `ScoredSite.listing` block (address, type, rent,
area, url, source) rendered as gold "On market" badges/rings, with sample
data labelled as such. No open AU commercial-listings feed exists
(researched; realestate.com.au scraping is a ToS violation — not doing it).

## D-018 — Analytics depth for fuel & EV: OLS regression + DC-fast split *(2026-07-09)*

**Choice:** two engine additions, both precomputed (D-013 pattern):

1. **OLS regression per vertical** (`ols_regression` in
   compute_analytics.py): log1p(competitor count) on the leakage-guarded
   feature set; coefficients with SE/t/two-tailed p, standardised betas for
   driver ranking, R²/adjusted R²; stored as `analytics_models.kind='ols'`.
   First run: R² 0.42–0.58 for mature categories and **0.166 for EV** —
   Queensland's charger network is not yet explained by demand
   fundamentals, which is the first-mover argument printed in the report.
2. **DC-fast vs AC destination charger split**
   (`etl/scripts/enrich_ev_chargers.py`): derived from the OSM tags already
   stored in `pois.raw` (CHAdeMO/CCS sockets, `*:output` ≥ 50 kW,
   supercharger naming) into `pois.subcategory` — first run: 121 DC-fast /
   16 AC / 99 unspecified of 236. Aggregated per cell (`n_dc_fast`), kept
   **out** of EV model features (subset of the target — leakage), reported
   in correlations and report copy.

**Evaluated and rejected:** QLD open data has no EV-registrations-by-
geography dataset (the by-suburb registrations resource has no fuel-type
column — checked 2026-07-09). Revisit if TMR publishes one; grid
hosting-capacity maps (audit §9) remain the next EV data moat, owner-gated.

## D-019 — Interactive analysis: live priorities, inspectable cells, advertised listings, one consult door *(2026-07-09, owner-directed)*

Four owner review asks, resolved together:

1. **Listings advertise themselves.** `lease_listings.listing_type`
   (sale|lease|rent) flows end-to-end (CSV column, Domain client maps
   buy→sale / lease→lease, contract `SiteListing.listingType`). The map
   popup for an on-market site now leads with a **For sale / For lease /
   For rent** chip, property type, area/price and the "View listing →"
   link — the future agent-referral surface.
2. **The statistical surfaces are inspectable.** Both analysis fills are
   `interactiveLayerIds`: pointer cursor over cells, click → a cell popup
   showing the numbers behind the paint — opportunity score, SVM
   suitability, Gi* z + confidence class, competitors in cell, residents,
   mean AADT (tile attributes extended with `aadt_mean`, `population`).
   One popup at a time (cell clicks deselect sites and vice versa); the
   surface pill says "click a cell for its statistics".
3. **One painted door.** The dropdown no longer lists takeaway/café/
   restaurant separately: `BUSINESS_OPTIONS` = EV + Fuel, plus a single
   **"Other business types"** consultancy entry (`OTHER_VERTICALS`) that
   opens `ConsultancyModal`. Hero chips match. The `BusinessType` union
   keeps all five values — the API/mock still score them; only the UI
   funnel changed.
4. **The map responds to criteria.** "Scoring priorities" sliders
   (traffic/population/competition/accessibility, seeded from the
   vertical's `VERTICAL_WEIGHTS`, now exported from `lib/scoring.ts`)
   re-compute every site's composite client-side — identical maths to the
   server composite, different weight vector, normalised so percentages
   always sum to 100. Ranking, list, marker colours and numbers update
   instantly; a "custom weights" tag + reset appear when off-defaults.
   Honest scope: sliders re-weight the *composite*; the precomputed hex
   surfaces (D-013/D-015) stay per-vertical — re-weighting those is an M4
   server-side feature if ever needed.

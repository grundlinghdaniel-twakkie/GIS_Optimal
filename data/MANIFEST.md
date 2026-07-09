# Data Manifest
*Every dataset Cartolith ingests: source, licence, access path, refresh
cadence. Raw files live in `data/raw/<source>/` (gitignored) and are fetched
by the loader scripts themselves — a fresh clone rebuilds the DB from nothing
(DECISIONS.md D-002). Loaders are idempotent; re-run any time.*

Current ingest scope: **QLD** (`CARTOLITH_STATE` env, default `QLD`). Schema is
national; going national = re-running loaders per state (SPEC.md M4).

| Dataset | Table | Loader | Source & access | Licence | Refresh |
|---|---|---|---|---|---|
| SA2 boundaries (ASGS Ed.3 2021) | `population_areas.geom` | `load_abs_population.py` | ABS ArcGIS FeatureServer `geo.abs.gov.au/arcgis/rest/services/ASGS2021/SA2/FeatureServer/0` — paged GeoJSON, server-side generalised (~50m). *Alternative:* ASGS GeoPackage download if the FeatureServer retires. | CC BY 4.0 (attribute ABS) | Never (next ASGS edition 2026 → new `source`) |
| Census 2021 population & income (G01/G02) | `population_areas.population, median_income` | `load_abs_population.py` | DataPack zip `abs.gov.au/census/find-census-data/datapacks/download/2021_GCP_SA2_for_{STATE}_short-header.zip` (~13MB/state), cached in `data/raw/abs/` | CC BY 4.0 | Never (Census 2026 → new `source`) |
| Competitor POIs (fast_food, cafe, restaurant, fuel) | `pois` | `load_osm_pois.py` | OSM Overpass (`overpass-api.de`), per-category query within state area; responses cached in `data/raw/osm/` | ODbL — **attribute "© OpenStreetMap contributors"** (done in web footer/map attribution) | Monthly (delete cache file to force refetch) |
| QLD road location & traffic (AADT) | `traffic_counts` | `load_qld_traffic.py` | data.qld.gov.au dataset `road-location-and-traffic-data` CSV (10m interval points; sampled to 1 per 500m), cached in `data/raw/qld_traffic/` | CC BY 4.0 (QLD Govt / TMR) | Yearly (new CSV URL → update `etl/config.py`) |
| EV charger subcategory (DC-fast vs AC) | `pois.subcategory` | `enrich_ev_chargers.py` | Derived from OSM tags already stored in `pois.raw` (sockets, output kW, supercharger naming) — no fetch (D-018) | ODbL (derived) | After each OSM refresh |
| Commercial listings — sample seed | `lease_listings` | `load_listings.py` | `data/listings/sample_qld_commercial.csv` (in repo, `source='sample'`, clearly labelled in UI) | n/a (synthetic demo) | Manual |
| Commercial listings — Domain API | `lease_listings` | `load_listings.py` | `POST api.domain.com.au/v1/listings/commercial/_search` (buy+lease, QLD) — runs when `DOMAIN_API_KEY` set (D-017) | Domain API ToS — review at signup | Weekly once keyed |
| Water mask (ABS Mesh Block 2021, category 'Water') | `water_areas` | `load_abs_water.py` | ABS ASGS2021 MB FeatureServer, server-side filtered to the state's 911 Water mesh blocks — candidate sites sampled from road points must never sit on a bridge over water | CC BY 4.0 (attribute ABS) | Never (next ASGS edition) |

## Known-good but not yet ingested

| Dataset | Why it matters | Blocked on |
|---|---|---|
| **Open Charge Map** (`api.openchargemap.io/v3/poi`) | The canonical open EV-charger register — richer than OSM's 236 QLD `charging_station` POIs (operator, sockets, kW, status). Would harden EV competitor counts and the Gi*/SVM/opportunity surfaces. Ingest as `source='ocm'` with ~100 m proximity dedupe vs OSM chargers; licence **CC BY-SA 4.0** (share-alike — fine for scoring outputs; review before redistributing raw merged data). Probed 2026-07-09: API up, anonymous access 403 — needs the free key. | Owner signup (free key) — NEEDED_FROM_YOU.md |
| ABS SEIFA 2021 (SA2 indexes) | Socio-economic advantage per SA2, CC BY 4.0 — turns the report's "median income fit" into a real index | Nothing — one loader, M3 report work |
| QGSO population projections (SA2, to 2046) | QLD Govt open projections, CC BY 4.0 — makes the "Growth index" premium criterion real instead of illustrative | Nothing — one loader, M3 report work |
| QLD realtime fuel prices (`fuelpricesqld.com.au` API) | Realtime layer (M4), fuel-station ground truth | Owner signup/token — NEEDED_FROM_YOU.md |
| NSW FuelCheck API | Go-national fuel | Owner signup |
| NSW/VIC AADT equivalents | Go-national traffic | M4 |
| Grid hosting capacity (Energex/Ergon) | EV feasibility moat — a site with traffic but no feeder headroom is not viable (audit §9) | Licence review, M4 |

## Evaluated and rejected (2026-07-09)

- **QLD EV registrations by geography** — the data.qld.gov.au vehicle
  registrations "by Suburb" resource has no fuel-type column; no open QLD
  dataset provides EV counts by postcode/suburb. Revisit if TMR publishes
  one under the Zero Emission Vehicle strategy (D-018).
- **Scraping realestate.com.au / commercial portals** — ToS violation; not
  doing it. Domain's official API is the sanctioned path (D-017).

## Unreachable from this environment (2026-07-07)

- `api.data.abs.gov.au` (ABS Data API, SDMX) — DNS fails in the codespace.
  Not needed: DataPacks cover census attrs. Revisit for finer indicators.

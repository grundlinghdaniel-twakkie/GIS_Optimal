"""Single source of truth for ETL constants — table names, source URLs,
categories. No magic strings in loader scripts (DECISIONS.md D-009).

Scope: STATE limits ingest volume for local dev (DECISIONS.md; schema stays
national). Override with env CARTOLITH_STATE.
"""

import os
from pathlib import Path

# --- Scope -----------------------------------------------------------------
STATE = os.environ.get("CARTOLITH_STATE", "QLD")  # ABS state abbreviation
STATE_NAME = {"QLD": "Queensland", "NSW": "New South Wales", "VIC": "Victoria",
              "SA": "South Australia", "WA": "Western Australia", "TAS": "Tasmania",
              "NT": "Northern Territory", "ACT": "Australian Capital Territory"}[STATE]
# ISO 3166-2 code for Overpass area lookups
STATE_ISO = f"AU-{STATE}"

# --- Paths (D-002: raw files under data/raw/<source>/) ----------------------
REPO_ROOT = Path(__file__).resolve().parents[1]
DATA_RAW = REPO_ROOT / "data" / "raw"

# --- Database tables ---------------------------------------------------------
SCHEMA = "cartolith"
T_POPULATION = f"{SCHEMA}.population_areas"
T_POIS = f"{SCHEMA}.pois"
T_TRAFFIC = f"{SCHEMA}.traffic_counts"

# --- Source identifiers (the `source` column) --------------------------------
SRC_ABS_CENSUS = "abs_census_2021"
SRC_OSM = "osm"
SRC_QLD_TRAFFIC = "qld_tmr_road_traffic"

# --- ABS: SA2 boundaries (ASGS Ed.3 2021) ------------------------------------
# ArcGIS FeatureServer, paged GeoJSON. Verified 2026-07-07.
ABS_SA2_FEATURESERVER = (
    "https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/SA2/FeatureServer/0/query"
)
ABS_SA2_PAGE_SIZE = 500  # server max 2000; smaller pages keep payloads sane
# Degrees; ~50m at these latitudes. Server-side generalisation for tile-friendly
# polygons (full-res boundaries aren't needed for choropleths or catchments).
ABS_SA2_MAX_OFFSET = 0.0005
F_SA2_CODE = "sa2_code_2021"
F_SA2_NAME = "sa2_name_2021"
F_STATE_NAME = "state_name_2021"

# --- ABS: Mesh Block 2021 water polygons (candidate-site water mask) ---------
# Same ArcGIS service family as SA2. 911 QLD 'Water' mesh blocks
# (verified 2026-07-09) — rivers, lakes, estuaries. Candidates sampled from
# road points must never sit on a bridge over water.
T_WATER = f"{SCHEMA}.water_areas"
SRC_ABS_MB = "abs_mb_2021"
ABS_MB_FEATURESERVER = (
    "https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/MB/FeatureServer/0/query"
)
ABS_MB_PAGE_SIZE = 200  # water MBs can be huge multipolygons — small pages
F_MB_CODE = "mb_code_2021"
F_MB_CATEGORY = "mb_category_2021"
MB_WATER_CATEGORY = "Water"

# --- ABS: Census 2021 DataPack (G01 population, G02 medians) -----------------
# Verified 2026-07-07 (12.6MB for QLD). {state} e.g. 'QLD'.
ABS_DATAPACK_URL = (
    "https://www.abs.gov.au/census/find-census-data/datapacks/download/"
    "2021_GCP_SA2_for_{state}_short-header.zip"
)
# Columns within DataPack CSVs
DP_COL_SA2 = "SA2_CODE_2021"
DP_G01_TOTAL_POP = "Tot_P_P"
DP_G02_MEDIAN_INCOME = "Median_tot_prsnl_inc_weekly"  # $/week, personal

# --- OSM Overpass: competitor POIs -------------------------------------------
OVERPASS_URL = "https://overpass-api.de/api/interpreter"
OVERPASS_MIRROR_URL = "https://overpass.kumi.systems/api/interpreter"
OVERPASS_TIMEOUT_S = 300
# Overpass etiquette: identify the client or get 406/429
HTTP_USER_AGENT = "cartolith-etl/0.1 (site-selection research; github.com/garaxer/spatial-cartolith)"
# category (our vertical-facing key) -> OSM amenity value
POI_CATEGORIES = {
    "fast_food": "fast_food",
    "cafe": "cafe",
    "restaurant": "restaurant",
    "fuel": "fuel",
    "charging_station": "charging_station",  # EV vertical (D-012)
}

# --- EV charger enrichment (D-018) -------------------------------------------
# A charger is DC-fast if any of these OSM socket tags is present with a
# count, or a *:output tag parses to >= DC_FAST_MIN_KW, or the name/brand
# names a supercharger. Everything else with type1/type2 sockets or a lower
# output is an AC destination post; otherwise unspecified.
DC_FAST_SOCKET_TAGS = ("socket:chademo", "socket:ccs", "socket:type2_combo")
AC_SOCKET_TAGS = ("socket:type2", "socket:type1", "socket:type2_cable")
DC_FAST_MIN_KW = 50
SUBCAT_DC_FAST = "dc_fast"
SUBCAT_AC = "ac_destination"
SUBCAT_UNSPECIFIED = "unspecified"

# --- Commercial listings (D-017) ----------------------------------------------
T_LISTINGS = f"{SCHEMA}.lease_listings"
# CSV drop folder: any *.csv here is imported (columns documented in
# load_listings.py). data/listings/sample_qld_commercial.csv ships as a
# clearly-labelled demo set (source='sample') until a live feed is keyed.
LISTINGS_DIR = REPO_ROOT / "data" / "listings"
SRC_LISTING_SAMPLE = "sample"
SRC_DOMAIN = "domain"
# Domain Agents & Listings API (owner-gated key: NEEDED_FROM_YOU.md).
# Verified 2026-07-09: https://developer.domain.com.au/docs/v1/apis/
#   pkg_agents_listings/references/listings_detailedcommercialsearch/
DOMAIN_API_KEY_ENV = "DOMAIN_API_KEY"
DOMAIN_COMMERCIAL_SEARCH_URL = "https://api.domain.com.au/v1/listings/commercial/_search"
DOMAIN_PAGE_SIZE = 100

# --- Spatial analytics engine (D-013) ----------------------------------------
T_GRID_CELLS = f"{SCHEMA}.grid_cells"
T_GRID_ANALYTICS = f"{SCHEMA}.grid_analytics"
T_ANALYTICS_MODELS = f"{SCHEMA}.analytics_models"
# Hexagon edge length in metres (EPSG:3857) — ~2.6 km² cells, suburb-scale.
ANALYTICS_HEX_SIZE_M = 1_000
# Getis-Ord Gi*: k nearest neighbours (binary weights, self included — the
# "star" variant). k=8 approximates queen contiguity on a hex grid while
# tolerating gaps (cells only exist where data exists).
ANALYTICS_KNN_K = 8
# Gi* z thresholds -> ArcGIS-style confidence classes (90/95/99%)
ANALYTICS_Z_BREAKS = (1.645, 1.960, 2.576)
# SVM training: cap negatives at N x positives (class balance + O(n²) kernel)
ANALYTICS_SVM_NEG_RATIO = 4
ANALYTICS_SVM_SEED = 42
ANALYTICS_SVM_CV_FOLDS = 5
# business vertical -> competitor POI category (mirrors
# handlers/src/scoring/verticals.ts COMPETITOR_CATEGORY — the cross-package
# contract is the category string set in POI_CATEGORIES)
VERTICAL_CATEGORY = {
    "takeaway": "fast_food",
    "cafe": "cafe",
    "restaurant": "restaurant",
    "fuel": "fuel",
    "ev": "charging_station",
}

# --- QLD Transport & Main Roads: road location & traffic (AADT) --------------
# Verified 2026-07-07. Rows every 10m along state-declared roads.
QLD_TRAFFIC_CSV_URL = (
    "https://www.data.qld.gov.au/dataset/1c1d8224-0a5e-4a0c-ad6f-025096d206ba/"
    "resource/daab3617-077f-450a-a1c0-57c26d8ba47c/download/"
    "road-location-and-traffic-data_20260630.csv"
)
QLD_TRAFFIC_YEAR = 2026  # from source filename date
# Keep one point roughly every N km along each road section (source is 10m)
QLD_TRAFFIC_SAMPLE_KM = 0.5

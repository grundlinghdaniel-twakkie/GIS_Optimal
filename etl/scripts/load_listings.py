"""Load commercial listings -> cartolith.lease_listings (D-017).

Listings are the point of the product for fuel/EV: an "optimal site" you can
actually acquire. Two sources, both idempotent (upsert on (source, source_id)):

1. CSV drop folder — every data/listings/*.csv is imported. Columns:
     source, source_id, address, suburb, state, postcode, property_type,
     listing_type (sale|lease|rent), rent_pa, area_sqm, url, lat, lng,
     listed_at (YYYY-MM-DD)
   data/listings/sample_qld_commercial.csv ships in the repo as a clearly
   labelled demo set (source='sample') so the pipeline demos end to end.

2. Domain Agents & Listings API (commercial search) — runs only when the
   DOMAIN_API_KEY env var is set (free developer signup — owner action,
   NEEDED_FROM_YOU.md). POST /v1/listings/commercial/_search per search
   mode (buy + lease), QLD, paged.

Run: python scripts/load_listings.py
"""

import csv
import json
import os
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402

SCHEMA_SQL = cfg.REPO_ROOT / "db" / "init" / "004_fuel_ev.sql"

UPSERT_SQL = f"""
    INSERT INTO {cfg.T_LISTINGS}
        (source, source_id, address, suburb, state, postcode, rent_pa,
         area_sqm, property_type, listing_type, listed_at, url, status,
         geom, raw)
    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'active',
            ST_SetSRID(ST_MakePoint(%s, %s), 4326), %s)
    ON CONFLICT (source, source_id) DO UPDATE SET
        address = EXCLUDED.address, suburb = EXCLUDED.suburb,
        state = EXCLUDED.state, postcode = EXCLUDED.postcode,
        rent_pa = EXCLUDED.rent_pa, area_sqm = EXCLUDED.area_sqm,
        property_type = EXCLUDED.property_type,
        listing_type = EXCLUDED.listing_type,
        listed_at = EXCLUDED.listed_at, url = EXCLUDED.url,
        status = 'active', geom = EXCLUDED.geom, raw = EXCLUDED.raw
"""


def _num(v: str | None) -> float | None:
    try:
        return float(v) if v not in (None, "") else None
    except ValueError:
        return None


def load_csvs(cur) -> int:
    n = 0
    for path in sorted(cfg.LISTINGS_DIR.glob("*.csv")):
        with open(path, newline="", encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                lat, lng = _num(row.get("lat")), _num(row.get("lng"))
                if lat is None or lng is None:
                    continue
                cur.execute(UPSERT_SQL, (
                    row.get("source") or cfg.SRC_LISTING_SAMPLE,
                    row["source_id"],
                    row.get("address"), row.get("suburb"),
                    row.get("state") or cfg.STATE, row.get("postcode"),
                    _num(row.get("rent_pa")), _num(row.get("area_sqm")),
                    row.get("property_type"),
                    (row.get("listing_type") or "").strip().lower() or None,
                    row.get("listed_at") or None,
                    row.get("url"), lng, lat,
                    json.dumps({"csv": path.name}),
                ))
                n += 1
        print(f"  {path.name}: imported")
    return n


def load_domain(cur, api_key: str) -> int:
    """Commercial listings for the configured state, buy + lease."""
    n = 0
    for mode in ("buy", "lease"):
        page = 1
        while True:
            resp = requests.post(
                cfg.DOMAIN_COMMERCIAL_SEARCH_URL,
                headers={"X-Api-Key": api_key,
                         "User-Agent": cfg.HTTP_USER_AGENT},
                json={
                    "searchMode": mode,
                    "locations": [{"state": cfg.STATE}],
                    "page": page,
                    "pageSize": cfg.DOMAIN_PAGE_SIZE,
                },
                timeout=60,
            )
            resp.raise_for_status()
            items = resp.json()
            if not items:
                break
            for item in items:
                geo = (item.get("geoLocation") or {})
                lat, lng = geo.get("latitude"), geo.get("longitude")
                if lat is None or lng is None:
                    continue
                addr = item.get("headline") or item.get("displayableAddress")
                cur.execute(UPSERT_SQL, (
                    cfg.SRC_DOMAIN, str(item["id"]),
                    item.get("displayableAddress") or addr,
                    (item.get("address") or {}).get("suburb"),
                    cfg.STATE,
                    (item.get("address") or {}).get("postcode"),
                    None,
                    _num(str((item.get("landArea") or ""))),
                    (item.get("propertyTypes") or [None])[0],
                    "sale" if mode == "buy" else "lease",
                    None,
                    item.get("listingUrl") or item.get("seoUrl"),
                    lng, lat, json.dumps(item),
                ))
                n += 1
            if len(items) < cfg.DOMAIN_PAGE_SIZE:
                break
            page += 1
    return n


def main() -> None:
    with connect() as conn:
        conn.execute(SCHEMA_SQL.read_text())
        with conn.cursor() as cur:
            n = load_csvs(cur)
            print(f"csv: upserted {n} listings")
            api_key = os.environ.get(cfg.DOMAIN_API_KEY_ENV)
            if api_key:
                n = load_domain(cur, api_key)
                print(f"domain: upserted {n} listings")
            else:
                print(f"domain: skipped ({cfg.DOMAIN_API_KEY_ENV} not set — "
                      "owner action, see docs/NEEDED_FROM_YOU.md)")
        conn.commit()


if __name__ == "__main__":
    main()

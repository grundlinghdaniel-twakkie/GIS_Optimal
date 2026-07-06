"""Load competitor POIs from OSM Overpass -> cartolith.pois.

One query per category (fast_food, cafe, restaurant, fuel — cfg.POI_CATEGORIES)
within the configured state. Nodes use their coords; ways/relations use the
Overpass-provided centre. Raw responses cached in data/raw/osm/ (D-002).

Idempotent: upserts on (source, source_id). Run: python load_osm_pois.py
"""

import json
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402


def overpass_query(amenity: str) -> str:
    return f"""
    [out:json][timeout:{cfg.OVERPASS_TIMEOUT_S}];
    area["ISO3166-2"="{cfg.STATE_ISO}"][admin_level=4]->.state;
    nwr["amenity"="{amenity}"](area.state);
    out center tags;
    """


def fetch_category(category: str, amenity: str) -> list[dict]:
    cache = cfg.DATA_RAW / "osm" / f"{cfg.STATE}_{category}.json"
    if cache.exists() and cache.stat().st_size > 0:
        print(f"{category}: cached ({cache.name})")
        return json.loads(cache.read_text())["elements"]
    print(f"{category}: querying Overpass…")
    resp = None
    for url in (cfg.OVERPASS_URL, cfg.OVERPASS_MIRROR_URL):
        resp = requests.post(
            url,
            data={"data": overpass_query(amenity)},
            headers={"User-Agent": cfg.HTTP_USER_AGENT},
            timeout=cfg.OVERPASS_TIMEOUT_S + 60,
        )
        if resp.ok:
            break
        print(f"  {url} -> {resp.status_code}, trying mirror")
    assert resp is not None
    resp.raise_for_status()
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(resp.text)
    return resp.json()["elements"]


def coords(el: dict) -> tuple[float, float] | None:
    if el["type"] == "node":
        return el.get("lon"), el.get("lat")
    centre = el.get("center") or {}
    return (centre.get("lon"), centre.get("lat")) if centre else None


def main() -> None:
    with connect() as conn, conn.cursor() as cur:
        for category, amenity in cfg.POI_CATEGORIES.items():
            elements = fetch_category(category, amenity)
            n = 0
            for el in elements:
                pos = coords(el)
                if not pos or pos[0] is None:
                    continue
                tags = el.get("tags", {})
                cur.execute(
                    f"""
                    INSERT INTO {cfg.T_POIS}
                        (source, source_id, category, name, brand, geom, raw)
                    VALUES (%s, %s, %s, %s, %s,
                            ST_SetSRID(ST_MakePoint(%s, %s), 4326), %s)
                    ON CONFLICT (source, source_id) DO UPDATE SET
                        category = EXCLUDED.category,
                        name = EXCLUDED.name,
                        brand = EXCLUDED.brand,
                        geom = EXCLUDED.geom,
                        raw = EXCLUDED.raw
                    """,
                    (
                        cfg.SRC_OSM,
                        f"{el['type']}/{el['id']}",
                        category,
                        tags.get("name"),
                        tags.get("brand"),
                        pos[0],
                        pos[1],
                        json.dumps(tags),
                    ),
                )
                n += 1
            print(f"{category}: upserted {n}")


if __name__ == "__main__":
    main()

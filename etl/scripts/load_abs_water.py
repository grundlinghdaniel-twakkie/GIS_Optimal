"""Load ABS Mesh Block 2021 'Water' polygons -> cartolith.water_areas.

The water mask keeps candidate sites on land: candidates are sampled from
high-AADT road points, and roads cross rivers on bridges — the scoring SQL
excludes any candidate that intersects these polygons (a site advertised
mid-river costs us all credibility).

Source: ABS ASGS2021 Mesh Block FeatureServer (same family as the SA2
loader), filtered server-side to the state's 'Water' category mesh blocks
(911 for QLD). Licence CC BY 4.0. Idempotent: upserts on mb_code.

Run: python load_abs_water.py
"""

import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402

SCHEMA_FILE = cfg.REPO_ROOT / "db" / "init" / "004_water.sql"


def fetch_water_pages():
    """Yield GeoJSON features for the state's Water mesh blocks, paged."""
    offset = 0
    while True:
        params = {
            "where": (
                f"{cfg.F_STATE_NAME}='{cfg.STATE_NAME}' "
                f"AND {cfg.F_MB_CATEGORY}='{cfg.MB_WATER_CATEGORY}'"
            ),
            "outFields": cfg.F_MB_CODE,
            "outSR": 4326,
            "f": "geojson",
            "resultOffset": offset,
            "resultRecordCount": cfg.ABS_MB_PAGE_SIZE,
            # Same server-side generalisation as SA2 (~50m) — plenty for a
            # point-in-water test against 1km-scale candidate spacing.
            "maxAllowableOffset": cfg.ABS_SA2_MAX_OFFSET,
            "orderByFields": cfg.F_MB_CODE,
        }
        resp = requests.get(cfg.ABS_MB_FEATURESERVER, params=params, timeout=180)
        resp.raise_for_status()
        features = resp.json().get("features", [])
        if not features:
            return
        yield from features
        offset += cfg.ABS_MB_PAGE_SIZE
        print(f"  water polygons fetched: {offset}", end="\r")


def main() -> None:
    upserted = 0
    skipped = 0
    with connect() as conn:
        conn.execute(SCHEMA_FILE.read_text())  # idempotent DDL (D-002 pattern)
        with conn.cursor() as cur:
            for feat in fetch_water_pages():
                geometry = feat.get("geometry")
                if not geometry or not geometry.get("coordinates"):
                    skipped += 1
                    continue
                import json

                cur.execute(
                    f"""
                    INSERT INTO {cfg.T_WATER} (mb_code, source, state_name, geom)
                    VALUES (%s, %s, %s,
                            ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(
                                ST_GeomFromGeoJSON(%s), 4326)), 3)))
                    ON CONFLICT (mb_code) DO UPDATE SET
                        source = EXCLUDED.source,
                        state_name = EXCLUDED.state_name,
                        geom = EXCLUDED.geom
                    """,
                    (
                        feat["properties"][cfg.F_MB_CODE],
                        cfg.SRC_ABS_MB,
                        cfg.STATE_NAME,
                        json.dumps(geometry),
                    ),
                )
                upserted += 1
        conn.commit()
    print(f"\nwater_areas: upserted {upserted}, skipped {skipped} (no geometry)")


if __name__ == "__main__":
    main()

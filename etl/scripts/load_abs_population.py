"""Load ABS SA2 boundaries + Census 2021 attributes -> cartolith.population_areas.

Boundaries: ABS ASGS2021 FeatureServer, paged GeoJSON, server-side generalised.
Attributes: Census DataPack zip (G01 total population, G02 median income),
downloaded to data/raw/abs/ (kept for reproducibility, D-002).

Idempotent: upserts on (source, area_code). Run: python load_abs_population.py
"""

import csv
import io
import json
import sys
import zipfile
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402


def fetch_datapack() -> Path:
    """Download the state DataPack zip if not already in data/raw/abs/."""
    url = cfg.ABS_DATAPACK_URL.format(state=cfg.STATE)
    dest = cfg.DATA_RAW / "abs" / url.rsplit("/", 1)[-1]
    if dest.exists() and dest.stat().st_size > 0:
        print(f"datapack cached: {dest.name}")
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"downloading {url}")
    resp = requests.get(url, timeout=300)
    resp.raise_for_status()
    dest.write_bytes(resp.content)
    return dest


def read_census_attrs(zip_path: Path) -> dict[str, dict]:
    """SA2 code -> {population, median_income} from G01/G02 CSVs in the zip."""
    attrs: dict[str, dict] = {}
    with zipfile.ZipFile(zip_path) as zf:
        def csv_rows(marker: str):
            names = [n for n in zf.namelist()
                     if marker in n and n.endswith(".csv") and "SA2" in n]
            if not names:
                raise RuntimeError(f"no {marker} SA2 csv in {zip_path.name}")
            with zf.open(names[0]) as f:
                yield from csv.DictReader(io.TextIOWrapper(f, "utf-8-sig"))

        for row in csv_rows("G01"):
            code = row[cfg.DP_COL_SA2]
            attrs.setdefault(code, {})["population"] = int(row[cfg.DP_G01_TOTAL_POP])
        for row in csv_rows("G02"):
            code = row[cfg.DP_COL_SA2]
            val = row.get(cfg.DP_G02_MEDIAN_INCOME) or None
            attrs.setdefault(code, {})["median_income"] = (
                float(val) if val not in (None, "") else None
            )
    return attrs


def fetch_boundary_pages():
    """Yield GeoJSON features for the state's SA2s, paging the FeatureServer."""
    offset = 0
    while True:
        params = {
            "where": f"{cfg.F_STATE_NAME}='{cfg.STATE_NAME}'",
            "outFields": f"{cfg.F_SA2_CODE},{cfg.F_SA2_NAME}",
            "outSR": 4326,
            "f": "geojson",
            "resultOffset": offset,
            "resultRecordCount": cfg.ABS_SA2_PAGE_SIZE,
            "maxAllowableOffset": cfg.ABS_SA2_MAX_OFFSET,
            "orderByFields": cfg.F_SA2_CODE,
        }
        resp = requests.get(cfg.ABS_SA2_FEATURESERVER, params=params, timeout=180)
        resp.raise_for_status()
        features = resp.json().get("features", [])
        if not features:
            return
        yield from features
        offset += cfg.ABS_SA2_PAGE_SIZE
        print(f"  boundaries fetched: {offset if features else offset}", end="\r")


def main() -> None:
    attrs = read_census_attrs(fetch_datapack())
    print(f"census attrs for {len(attrs)} SA2s")

    upserted = 0
    with connect() as conn, conn.cursor() as cur:
        skipped = 0
        for feat in fetch_boundary_pages():
            geometry = feat.get("geometry")
            # Special-purpose SA2s (Migratory/Offshore/No usual address) have
            # no geometry — nothing to put on a map.
            if not geometry or not geometry.get("coordinates"):
                skipped += 1
                continue
            props = feat["properties"]
            code = props[cfg.F_SA2_CODE]
            a = attrs.get(code, {})
            cur.execute(
                f"""
                INSERT INTO {cfg.T_POPULATION}
                    (source, area_code, area_name, population, median_income,
                     attrs, geom)
                VALUES (%s, %s, %s, %s, %s, %s,
                        ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(
                            ST_GeomFromGeoJSON(%s), 4326)), 3)))
                ON CONFLICT (source, area_code) DO UPDATE SET
                    area_name = EXCLUDED.area_name,
                    population = EXCLUDED.population,
                    median_income = EXCLUDED.median_income,
                    attrs = EXCLUDED.attrs,
                    geom = EXCLUDED.geom
                """,
                (
                    cfg.SRC_ABS_CENSUS,
                    code,
                    props[cfg.F_SA2_NAME],
                    a.get("population"),
                    a.get("median_income"),
                    json.dumps({"median_income_basis": "personal_weekly"}),
                    json.dumps(geometry),
                ),
            )
            upserted += 1
    print(f"\nupserted {upserted} population areas ({cfg.STATE}), {skipped} without geometry skipped")


if __name__ == "__main__":
    main()

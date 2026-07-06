"""Load QLD TMR road location & traffic data (AADT) -> cartolith.traffic_counts.

Source rows sit every 10m along state-declared roads; we keep one point per
QLD_TRAFFIC_SAMPLE_KM per road section+carriageway — plenty for nearest-AADT
scoring. CSV cached in data/raw/qld_traffic/ (D-002).

Idempotent: upserts on (source, site_id, year). Run: python load_qld_traffic.py
"""

import csv
import json
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402


def fetch_csv() -> Path:
    dest = cfg.DATA_RAW / "qld_traffic" / cfg.QLD_TRAFFIC_CSV_URL.rsplit("/", 1)[-1]
    if dest.exists() and dest.stat().st_size > 0:
        print(f"csv cached: {dest.name}")
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    print("downloading QLD traffic csv…")
    with requests.get(cfg.QLD_TRAFFIC_CSV_URL, timeout=600, stream=True) as resp:
        resp.raise_for_status()
        with open(dest, "wb") as f:
            for chunk in resp.iter_content(1 << 20):
                f.write(chunk)
    return dest


def sampled_rows(path: Path):
    """Yield one row per section+carriageway every ~QLD_TRAFFIC_SAMPLE_KM."""
    next_tdist: dict[str, float] = {}
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            key = f"{row['Road_Section_Id']}_{row['Carriageway_Code']}"
            tdist = float(row["Tdist_Start"])
            if tdist + 1e-9 < next_tdist.get(key, 0.0):
                continue
            next_tdist[key] = tdist + cfg.QLD_TRAFFIC_SAMPLE_KM
            yield key, tdist, row


def main() -> None:
    path = fetch_csv()
    n = skipped = 0
    with connect() as conn, conn.cursor() as cur:
        for key, tdist, row in sampled_rows(path):
            aadt = row.get("AADT")
            if not aadt or not row.get("Latitude") or not row.get("Longitude"):
                skipped += 1
                continue
            cur.execute(
                f"""
                INSERT INTO {cfg.T_TRAFFIC}
                    (source, site_id, description, aadt, year, geom, raw)
                VALUES (%s, %s, %s, %s, %s,
                        ST_SetSRID(ST_MakePoint(%s, %s), 4326), %s)
                ON CONFLICT (source, site_id, year) DO UPDATE SET
                    description = EXCLUDED.description,
                    aadt = EXCLUDED.aadt,
                    geom = EXCLUDED.geom,
                    raw = EXCLUDED.raw
                """,
                (
                    cfg.SRC_QLD_TRAFFIC,
                    f"{key}_{tdist:.3f}",
                    row.get("Description"),
                    int(float(aadt)),
                    cfg.QLD_TRAFFIC_YEAR,
                    float(row["Longitude"]),
                    float(row["Latitude"]),
                    json.dumps({"intervention": row.get("AADT_Intervention_Category")}),
                ),
            )
            n += 1
            if n % 5000 == 0:
                print(f"  upserted {n}…", end="\r")
    print(f"\nupserted {n} traffic points ({skipped} skipped)")


if __name__ == "__main__":
    main()

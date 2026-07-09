"""Classify EV chargers as DC-fast vs AC destination (D-018).

A 350 kW hub and a hotel wall post are not competitors in the same market
(ARCHITECTURE_AUDIT.md §9). OSM tags are patchy but present; they were kept
verbatim in pois.raw at load time, so this derives pois.subcategory without
refetching:

  dc_fast        any CHAdeMO/CCS socket tag, any *:output >= 50 kW, or a
                 supercharger by name/brand
  ac_destination type1/type2 sockets or a sub-50 kW output
  unspecified    no usable tags (still counted as generic competition)

Idempotent — recomputes every charger each run. Run after load_osm_pois.py:
  python scripts/enrich_ev_chargers.py
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as cfg  # noqa: E402
from db import connect  # noqa: E402

SCHEMA_SQL = cfg.REPO_ROOT / "db" / "init" / "004_fuel_ev.sql"

_KW = re.compile(r"(\d+(?:\.\d+)?)\s*kw", re.IGNORECASE)


def max_output_kw(tags: dict) -> float | None:
    """Largest kW figure across charging_station:output / socket:*:output."""
    best = None
    for key, value in tags.items():
        if not key.endswith(":output") and key != "charging_station:output":
            continue
        for m in _KW.finditer(str(value)):
            kw = float(m.group(1))
            best = kw if best is None or kw > best else best
    return best


def has_positive(tags: dict, keys: tuple[str, ...]) -> bool:
    """True when any socket-count tag is present and not explicitly zero/no."""
    for key in keys:
        v = str(tags.get(key, "")).strip().lower()
        if v and v not in ("0", "no"):
            return True
    return False


def classify(tags: dict) -> str:
    text = f"{tags.get('name', '')} {tags.get('brand', '')}".lower()
    kw = max_output_kw(tags)
    if (
        has_positive(tags, cfg.DC_FAST_SOCKET_TAGS)
        or (kw is not None and kw >= cfg.DC_FAST_MIN_KW)
        or "supercharger" in text
    ):
        return cfg.SUBCAT_DC_FAST
    if has_positive(tags, cfg.AC_SOCKET_TAGS) or kw is not None:
        return cfg.SUBCAT_AC
    return cfg.SUBCAT_UNSPECIFIED


def main() -> None:
    with connect() as conn:
        conn.execute(SCHEMA_SQL.read_text())
        with conn.cursor() as cur:
            cur.execute(
                f"SELECT id, raw FROM {cfg.T_POIS} WHERE category = 'charging_station'"
            )
            rows = cur.fetchall()
            counts: dict[str, int] = {}
            for poi_id, raw in rows:
                sub = classify(raw or {})
                counts[sub] = counts.get(sub, 0) + 1
                cur.execute(
                    f"UPDATE {cfg.T_POIS} SET subcategory = %s WHERE id = %s",
                    (sub, poi_id),
                )
        conn.commit()
    total = sum(counts.values())
    print(f"classified {total} chargers: " + ", ".join(
        f"{k}={v}" for k, v in sorted(counts.items())
    ))


if __name__ == "__main__":
    main()

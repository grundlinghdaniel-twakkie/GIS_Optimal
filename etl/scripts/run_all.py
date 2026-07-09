"""Run the full ETL pipeline in order — the one-command DB rebuild.

check_db -> ABS population -> OSM POIs -> QLD traffic -> spatial analytics.
Idempotent end to end (loaders upsert; analytics fully rebuilds its grid).
This is also the exact body of the future GitHub Actions ETL workflow (D-003).

Usage:  python scripts/run_all.py
"""

import subprocess
import sys
from pathlib import Path

STEPS = [
    "check_db.py",
    "load_abs_population.py",
    "load_osm_pois.py",
    "enrich_ev_chargers.py",
    "load_qld_traffic.py",
    "load_listings.py",
    "compute_analytics.py",
]


def main() -> None:
    here = Path(__file__).resolve().parent
    for step in STEPS:
        print(f"\n=== {step} " + "=" * max(0, 60 - len(step)))
        subprocess.run([sys.executable, str(here / step)], check=True)
    print("\nETL pipeline complete")


if __name__ == "__main__":
    main()

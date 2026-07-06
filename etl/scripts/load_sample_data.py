"""Load a handful of fake Brisbane-area rows so the schema can be queried
before real data sources are wired up. Idempotent (upserts on source ids).

Replace/extend with real loaders per etl/README.md.
"""

import json

from db import connect

LISTINGS = [
    ("sample", "L1", "123 Queen St", "Brisbane City", "QLD", "4000", 85000, 120, "retail", 153.0256, -27.4698),
    ("sample", "L2", "45 Logan Rd", "Woolloongabba", "QLD", "4102", 52000, 210, "retail", 153.0355, -27.4890),
    ("sample", "L3", "8 Brunswick St", "Fortitude Valley", "QLD", "4006", 61000, 95, "office", 153.0342, -27.4570),
]

TRAFFIC = [
    ("sample", "T1", "Queen St near mall", 24000, 2025, 153.0250, -27.4700),
    ("sample", "T2", "Logan Rd at Woolloongabba", 41000, 2025, 153.0350, -27.4885),
]


def main() -> None:
    with connect() as conn, conn.cursor() as cur:
        for s, sid, addr, suburb, state, pc, rent, area, ptype, lon, lat in LISTINGS:
            cur.execute(
                """
                INSERT INTO cartolith.lease_listings
                    (source, source_id, address, suburb, state, postcode,
                     rent_pa, area_sqm, property_type, geom, raw)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s,
                        ST_SetSRID(ST_MakePoint(%s, %s), 4326), %s)
                ON CONFLICT (source, source_id) DO UPDATE
                    SET rent_pa = EXCLUDED.rent_pa, raw = EXCLUDED.raw
                """,
                (s, sid, addr, suburb, state, pc, rent, area, ptype, lon, lat,
                 json.dumps({"note": "sample row"})),
            )
        for s, sid, desc, aadt, year, lon, lat in TRAFFIC:
            cur.execute(
                """
                INSERT INTO cartolith.traffic_counts
                    (source, site_id, description, aadt, year, geom, raw)
                VALUES (%s, %s, %s, %s, %s,
                        ST_SetSRID(ST_MakePoint(%s, %s), 4326), %s)
                ON CONFLICT (source, site_id, year) DO UPDATE
                    SET aadt = EXCLUDED.aadt, raw = EXCLUDED.raw
                """,
                (s, sid, desc, aadt, year, lon, lat, json.dumps({"note": "sample row"})),
            )
    print("Sample data loaded. Try:")
    print(
        "  SELECT l.address, t.aadt FROM cartolith.lease_listings l\n"
        "  JOIN LATERAL (SELECT aadt FROM cartolith.traffic_counts t\n"
        "                ORDER BY t.geom <-> l.geom LIMIT 1) t ON true;"
    )


if __name__ == "__main__":
    main()

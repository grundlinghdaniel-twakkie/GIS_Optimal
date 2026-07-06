"""Sanity check: connect to local PostGIS and print versions + table counts."""

from db import connect


def main() -> None:
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT version(), postgis_full_version()")
        pg, postgis = cur.fetchone()
        print(pg)
        print(postgis)
        for table in ("lease_listings", "traffic_counts", "population_areas"):
            cur.execute(f"SELECT count(*) FROM cartolith.{table}")
            print(f"cartolith.{table}: {cur.fetchone()[0]} rows")


if __name__ == "__main__":
    main()

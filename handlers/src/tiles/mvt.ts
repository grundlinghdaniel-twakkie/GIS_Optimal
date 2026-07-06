import { TILES } from "../config";
import type { TileLayer } from "./registry";

/**
 * Pure builders for ST_AsMVT tile queries — no IO, unit-testable
 * (DECISIONS.md D-009: functional core, effects at edges).
 */

export interface TileCoords {
  z: number;
  x: number;
  y: number;
}

/** A z/x/y is valid when integers and x,y within the zoom's tile grid. */
export function isValidTile({ z, x, y }: TileCoords): boolean {
  if (![z, x, y].every(Number.isInteger)) return false;
  if (z < 0 || z > 22) return false;
  const max = 2 ** z;
  return x >= 0 && x < max && y >= 0 && y < max;
}

export function withinZoom(layer: TileLayer, z: number): boolean {
  return z >= layer.minZoom && z <= layer.maxZoom;
}

/**
 * SQL for one MVT tile. Layer fields are trusted registry constants
 * (registry.ts); only z/x/y are parameterised.
 */
export function buildTileQuery(layer: TileLayer): string {
  const attrs = layer.attributes.join(", ");
  return `
    WITH bounds AS (
      SELECT ST_TileEnvelope($1, $2, $3) AS b
    ),
    mvtgeom AS (
      SELECT
        ST_AsMVTGeom(
          ST_Transform(t.${layer.geomColumn}, 3857),
          bounds.b, ${TILES.extent}, ${TILES.buffer}, true
        ) AS geom,
        ${attrs}
      FROM ${layer.table} t, bounds
      WHERE t.${layer.geomColumn} && ST_Transform(bounds.b, 4326)
    )
    SELECT ST_AsMVT(mvtgeom.*, '${layer.id}', ${TILES.extent}, 'geom') AS tile
    FROM mvtgeom
  `;
}

import { FastifyInstance } from "fastify";
import { DATA_STATE_HEADER, TILES } from "../config";
import { getPool } from "../db";
import { buildTileQuery, isValidTile, withinZoom } from "../tiles/mvt";
import { getLayer } from "../tiles/registry";

interface TileParams {
  layer: string;
  z: string;
  x: string;
  y: string;
}

export default async function tiles(app: FastifyInstance) {
  app.get<{ Params: TileParams }>("/:layer/:z/:x/:y", async (req, reply) => {
    const layer = getLayer(req.params.layer);
    if (!layer) {
      return reply.code(404).send({ error: "unknown layer" });
    }

    const coords = {
      z: Number(req.params.z),
      x: Number(req.params.x),
      // allow /14/x/y.mvt style requests
      y: Number(req.params.y.replace(/\.mvt$/, "")),
    };
    if (!isValidTile(coords)) {
      return reply.code(400).send({ error: "invalid tile coordinates" });
    }
    if (!withinZoom(layer, coords.z)) {
      return reply.code(204).send();
    }

    try {
      const { rows } = await getPool().query(buildTileQuery(layer), [
        coords.z,
        coords.x,
        coords.y,
      ]);
      const tile: Buffer | null = rows[0]?.tile ?? null;
      if (!tile || tile.length === 0) {
        return reply.code(204).send();
      }
      return reply
        .header("Content-Type", TILES.contentType)
        .header("Cache-Control", TILES.cacheControl)
        .send(tile);
    } catch (err) {
      // Database missing/asleep: degrade by serving nothing (D-006) — the
      // map hides the layer rather than erroring.
      req.log.warn({ err }, "tile query failed; degrading");
      return reply.code(204).header(DATA_STATE_HEADER, "unavailable").send();
    }
  });
}

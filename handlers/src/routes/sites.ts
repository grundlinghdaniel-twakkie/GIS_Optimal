import { FastifyInstance } from "fastify";
import { DATA_STATE_HEADER } from "../config";
import { getPool } from "../db";
import { CANDIDATES_SQL, SITE_METRICS_SQL } from "../scoring/sql";
import {
  AnalysisResult,
  bearingDeg,
  criteriaFromMetrics,
  scoreSite,
  siteName,
} from "../scoring/score";
import {
  COMPETITOR_CATEGORY,
  SEARCH,
  isBusinessType,
} from "../scoring/verticals";

interface SitesQuery {
  lat?: string;
  lng?: string;
  radius_km?: string;
  business?: string;
  label?: string;
}

interface CandidateRow {
  id: string;
  aadt: number;
  description: string | null;
  lng: number;
  lat: number;
  dist_m: number;
}

export default async function sites(app: FastifyInstance) {
  app.get<{ Querystring: SitesQuery }>("/", async (req, reply) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const business = req.query.business ?? "";
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isBusinessType(business)) {
      return reply.code(400).send({
        error: "required: lat, lng, business (takeaway|cafe|restaurant|fuel|ev)",
      });
    }
    const radiusKm = Math.min(
      Number(req.query.radius_km) || SEARCH.defaultRadiusKm,
      SEARCH.maxRadiusKm
    );
    const label = req.query.label ?? "Search area";

    try {
      const pool = getPool();
      const { rows: candidates } = await pool.query<CandidateRow>(
        CANDIDATES_SQL,
        [lng, lat, radiusKm * 1000]
      );

      if (candidates.length === 0) {
        // Outside data coverage (currently QLD): tell the client so it can
        // fall back to its offline mock (D-006).
        reply.header(DATA_STATE_HEADER, "empty");
        const empty: AnalysisResult = {
          area: { label, lat, lng },
          business,
          sites: [],
          generatedAt: new Date().toISOString(),
        };
        return reply.send(empty);
      }

      const sites = await Promise.all(
        candidates.map(async (c, i) => {
          const { rows } = await pool.query(SITE_METRICS_SQL, [
            c.lng,
            c.lat,
            COMPETITOR_CATEGORY[business],
            business,
          ]);
          const m = rows[0];
          const criteria = criteriaFromMetrics({
            aadt: c.aadt,
            population1km: m.population_1km,
            competitors500m: m.competitors_500m,
            roads400m: m.roads_400m,
          });
          return {
            id: `qld-${c.id}`,
            lng: c.lng,
            lat: c.lat,
            name: siteName(i, c.dist_m, bearingDeg(lat, lng, c.lat, c.lng), c.description),
            ...scoreSite(business, criteria),
            criteria,
            detail: {
              aadt: c.aadt,
              population1km: m.population_1km,
              competitorsWithin500m: m.competitors_500m,
            },
            // Spatial-analytics outputs (D-013); absent outside the grid
            ...(m.suitability != null && {
              model: {
                suitability: Math.round(m.suitability * 100),
                hotspotZ: Math.round(m.gi_z * 100) / 100,
                hotspotClass: m.hotspot_class as string,
              },
            }),
          };
        })
      );

      sites.sort((a, b) => b.score - a.score);
      const result: AnalysisResult = {
        area: { label, lat, lng },
        business,
        sites,
        generatedAt: new Date().toISOString(),
      };
      return reply.header(DATA_STATE_HEADER, "live").send(result);
    } catch (err) {
      req.log.warn({ err }, "sites query failed; degrading");
      return reply
        .code(503)
        .header(DATA_STATE_HEADER, "unavailable")
        .send({ error: "data source unavailable" });
    }
  });
}

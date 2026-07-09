import { FastifyInstance } from "fastify";
import { DATA_STATE_HEADER } from "../config";
import { getPool } from "../db";
import {
  CANDIDATES_SQL,
  LISTING_CANDIDATES_SQL,
  SITE_METRICS_SQL,
} from "../scoring/sql";
import {
  AnalysisResult,
  SiteListing,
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

interface ListingRow extends CandidateRow {
  address: string;
  suburb: string | null;
  property_type: string | null;
  listing_type: string | null;
  rent_pa: string | null; // pg NUMERIC arrives as string
  area_sqm: string | null;
  url: string | null;
  source: string;
}

/** Internal shape scored by the shared metrics query below. */
interface Candidate {
  id: string;
  lng: number;
  lat: number;
  aadt: number;
  name: string;
  listing?: SiteListing;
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
      // On-market listings lead the shortlist (D-017); high-AADT corridor
      // points fill the remaining candidate slots.
      const [{ rows: listingRows }, { rows: corridorRows }] = await Promise.all([
        pool.query<ListingRow>(LISTING_CANDIDATES_SQL, [lng, lat, radiusKm * 1000]),
        pool.query<CandidateRow>(CANDIDATES_SQL, [lng, lat, radiusKm * 1000]),
      ]);

      const candidates: Candidate[] = [
        ...listingRows.map((l) => ({
          id: `listing-${l.id}`,
          lng: l.lng,
          lat: l.lat,
          aadt: l.aadt,
          name: l.suburb ? `${l.address}, ${l.suburb}` : l.address,
          listing: {
            address: l.address,
            suburb: l.suburb ?? undefined,
            propertyType: l.property_type ?? undefined,
            listingType: l.listing_type ?? undefined,
            rentPa: l.rent_pa != null ? Number(l.rent_pa) : undefined,
            areaSqm: l.area_sqm != null ? Number(l.area_sqm) : undefined,
            url: l.url ?? undefined,
            source: l.source,
          },
        })),
        ...corridorRows
          .slice(0, Math.max(0, SEARCH.maxCandidates - listingRows.length))
          .map((c, i) => ({
            id: `qld-${c.id}`,
            lng: c.lng,
            lat: c.lat,
            aadt: c.aadt,
            name: siteName(i, c.dist_m, bearingDeg(lat, lng, c.lat, c.lng), c.description),
          })),
      ];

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
        candidates.map(async (c) => {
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
            id: c.id,
            lng: c.lng,
            lat: c.lat,
            name: c.name,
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
            ...(c.listing && { listing: c.listing }),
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

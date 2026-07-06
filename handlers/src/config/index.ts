import dotenv from "dotenv";
import path from "path";

// Load .env from repo root
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const LOCAL_DATABASE_URL =
  "postgresql://cartolith:cartolith@localhost:5432/cartolith";

const config = {
  stage: process.env.STAGE ?? "dev",
  emailFrom: process.env.EMAIL_FROM ?? "",
  emailTo: process.env.EMAIL_TO ?? "",
  isLambda: !!process.env.LAMBDA_TASK_ROOT,
  databaseUrl: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL,
};

/** Route path segments (shared shape with web/src/lib/constants.ts) */
export const API_PATHS = {
  tiles: "/tiles",
  sites: "/sites",
} as const;

/** Tile response tuning */
export const TILES = {
  extent: 4096,
  buffer: 64,
  /** browser/CDN cache; layers refresh monthly at most (data/MANIFEST.md) */
  cacheControl: "public, max-age=86400, s-maxage=604800",
  contentType: "application/vnd.mapbox-vector-tile",
} as const;

/** Header that marks a degraded (no-database) response — DECISIONS.md D-006 */
export const DATA_STATE_HEADER = "x-cartolith-data";

export default config;

import { Pool } from "pg";
import config from "./config";

// Lazy singleton pool: created on first query so `yarn dev` works with no
// database running (routes degrade per DECISIONS.md D-006). Pool size 1 —
// one Lambda container handles one request at a time; locally Fastify
// concurrency is low.
let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: config.databaseUrl, max: 1 });
    // Don't crash the process on idle-connection errors (e.g. DB restarted)
    pool.on("error", () => {
      pool = null;
    });
  }
  return pool;
}

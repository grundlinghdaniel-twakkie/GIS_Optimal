import { Pool } from "pg";
import config from "./config";

// Lazy singleton pool: created on first query so `yarn dev` works with no
// database running (routes degrade per DECISIONS.md D-006). Pool sized for
// intra-request parallelism: one scoring request fans out ~12 metric
// queries, and tile requests arrive in bursts of ~20 alongside — max:1
// serialises them past client timeouts (measured locally).
let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: config.databaseUrl, max: 8 });
    // Don't crash the process on idle-connection errors (e.g. DB restarted)
    pool.on("error", () => {
      pool = null;
    });
  }
  return pool;
}

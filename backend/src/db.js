import pg from "pg";
import { sampleSales } from "./sampleData.js";

const { Pool } = pg;

let pool = null;

if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Neon requires SSL. `sslmode=require` in the connection string also works;
    // this keeps managed Postgres connections working out of the box.
    ssl: { rejectUnauthorized: false },
  });
  pool.on("error", (err) => {
    console.error("Unexpected Postgres pool error:", err.message);
  });
}

export const usingDatabase = () => Boolean(pool);

/**
 * Returns sales rows from Neon Postgres when DATABASE_URL is set,
 * otherwise the bundled in-memory sample dataset. If the database is
 * configured but unreachable, falls back to sample data so the demo
 * API stays up, and reports that via `source`.
 */
export async function getSalesRows() {
  if (!pool) {
    return { rows: sampleSales, source: "sample-in-memory" };
  }

  try {
    const { rows } = await pool.query(
      `SELECT id,
              to_char(order_date, 'YYYY-MM-DD') AS order_date,
              region, category, product, customer_segment,
              units, revenue::float AS revenue, profit::float AS profit
         FROM sales
        ORDER BY order_date ASC`
    );
    if (!rows.length) {
      return { rows: sampleSales, source: "sample-in-memory-empty-db" };
    }
    return { rows, source: "neon-postgres" };
  } catch (err) {
    console.error("Database query failed, serving sample data:", err.message);
    return { rows: sampleSales, source: "sample-in-memory-db-error" };
  }
}

export async function closePool() {
  if (pool) await pool.end();
}

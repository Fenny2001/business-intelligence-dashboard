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
 * Idempotent first-boot setup for the demo database: creates the sales
 * table if needed and seeds the synthetic sample dataset when the table
 * is empty. Safe to run on every startup — existing data is untouched.
 */
export async function ensureDatabaseSeeded() {
  if (!pool) return { seeded: false, reason: "no DATABASE_URL" };
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS sales (
        id SERIAL PRIMARY KEY,
        order_date DATE NOT NULL,
        region VARCHAR(50) NOT NULL,
        category VARCHAR(80) NOT NULL,
        product VARCHAR(120) NOT NULL,
        customer_segment VARCHAR(50) NOT NULL,
        units INTEGER NOT NULL CHECK (units > 0),
        revenue NUMERIC(12,2) NOT NULL CHECK (revenue >= 0),
        profit NUMERIC(12,2) NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sales_order_date ON sales (order_date);
      CREATE INDEX IF NOT EXISTS idx_sales_region ON sales (region);
      CREATE INDEX IF NOT EXISTS idx_sales_category ON sales (category);
    `);
    const { rows } = await client.query("SELECT COUNT(*)::int AS n FROM sales");
    if (rows[0].n > 0) return { seeded: false, reason: `already has ${rows[0].n} rows` };

    await client.query("BEGIN");
    for (const r of sampleSales) {
      await client.query(
        `INSERT INTO sales (order_date, region, category, product, customer_segment, units, revenue, profit)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [r.order_date, r.region, r.category, r.product, r.customer_segment, r.units, r.revenue, r.profit]
      );
    }
    await client.query("COMMIT");
    return { seeded: true, rows: sampleSales.length };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch { /* no transaction */ }
    throw err;
  } finally {
    client.release();
  }
}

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

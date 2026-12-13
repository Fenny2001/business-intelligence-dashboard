import pg from "pg";
import { sampleSales } from "./sampleData.js";
import { DEMO_USER, hashPassword } from "./auth.js";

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

/* ------------------------------------------------------------------ */
/* Users (auth). Neon `users` table when DATABASE_URL is set; an       */
/* in-memory store otherwise so local/demo auth always works. The     */
/* demo account is seeded in both modes. Passwords are stored only    */
/* as scrypt hashes (see auth.js).                                    */
/* ------------------------------------------------------------------ */

const memoryUsers = new Map(); // email -> {id,name,email,passwordHash}
let memorySeq = 1;

function seedMemoryDemoUser() {
  if (!memoryUsers.has(DEMO_USER.email)) {
    memoryUsers.set(DEMO_USER.email, {
      id: memorySeq++,
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      passwordHash: hashPassword(DEMO_USER.password),
    });
  }
}
seedMemoryDemoUser();

export async function findUserByEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (pool) {
    try {
      const { rows } = await pool.query(
        "SELECT id, name, email, password_hash AS \"passwordHash\" FROM users WHERE email = $1",
        [normalized]
      );
      if (rows.length) return rows[0];
      // Fall through to memory store (covers DB-up-but-table-missing edge
      // and the demo account before first seed completes).
    } catch (err) {
      console.error("User lookup failed, checking in-memory store:", err.message);
    }
  }
  return memoryUsers.get(normalized) || null;
}

export async function createUser({ name, email, passwordHash }) {
  const normalized = String(email).trim().toLowerCase();
  if (pool) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, password_hash AS "passwordHash"`,
      [name.trim(), normalized, passwordHash]
    );
    return rows[0];
  }
  const user = {
    id: memorySeq++,
    name: name.trim(),
    email: normalized,
    passwordHash,
  };
  memoryUsers.set(normalized, user);
  return user;
}

/**
 * Idempotent first-boot setup for the demo database: creates the sales
 * and users tables if needed, seeds the synthetic sample dataset when
 * the sales table is empty, and ensures the demo auth account exists.
 * Safe to run on every startup — existing data is untouched.
 */
export async function ensureDatabaseSeeded() {
  if (!pool) return { seeded: false, reason: "no DATABASE_URL", demoUser: "in-memory" };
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
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    // Demo account (documented in README + login page). Insert-only:
    // never overwrites an existing row/password.
    await client.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      [DEMO_USER.name, DEMO_USER.email, hashPassword(DEMO_USER.password)]
    );
    const { rows } = await client.query("SELECT COUNT(*)::int AS n FROM sales");
    if (rows[0].n > 0) {
      return { seeded: false, reason: `already has ${rows[0].n} rows`, demoUser: "ensured" };
    }

    await client.query("BEGIN");
    for (const r of sampleSales) {
      await client.query(
        `INSERT INTO sales (order_date, region, category, product, customer_segment, units, revenue, profit)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [r.order_date, r.region, r.category, r.product, r.customer_segment, r.units, r.revenue, r.profit]
      );
    }
    await client.query("COMMIT");
    return { seeded: true, rows: sampleSales.length, demoUser: "ensured" };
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

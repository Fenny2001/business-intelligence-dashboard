// Seeds Neon Postgres with the sample dataset.
// Usage:  DATABASE_URL="postgres://..." npm run seed
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import { sampleSales } from "../src/sampleData.js";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Copy your Neon connection string and re-run:");
  console.error('  DATABASE_URL="postgres://user:pass@host/db?sslmode=require" npm run seed');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, "..", "..", "db", "schema.sql");

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  const schema = await readFile(schemaPath, "utf8");
  await pool.query(schema);
  await pool.query("TRUNCATE TABLE sales RESTART IDENTITY");

  for (const row of sampleSales) {
    await pool.query(
      `INSERT INTO sales (order_date, region, category, product, customer_segment, units, revenue, profit)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [row.order_date, row.region, row.category, row.product, row.customer_segment, row.units, row.revenue, row.profit]
    );
  }

  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM sales");
  console.log(`Seeded ${rows[0].count} sample sales rows into Neon Postgres.`);
} catch (err) {
  console.error("Seeding failed:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}

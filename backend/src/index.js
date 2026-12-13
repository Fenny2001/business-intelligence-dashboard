import "dotenv/config";
import express from "express";
import cors from "cors";
import { getSalesRows, usingDatabase } from "./db.js";
import { filterRows, computeKpis, monthlyTrend, groupBy, topProducts } from "./analytics.js";
import { REGIONS_LIST, CATEGORIES_LIST } from "./sampleData.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    name: "Business Intelligence Dashboard API",
    status: "ok",
    dataNote: "Sample/demo data only — not real company data.",
    endpoints: ["/api/health", "/api/kpis", "/api/sales", "/api/products/top"],
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "business-intelligence-dashboard-api",
    database: usingDatabase() ? "configured (Neon Postgres)" : "not configured — serving in-memory sample data",
    timestamp: new Date().toISOString(),
  });
});

// GET /api/kpis?region=East&category=Electronics
app.get("/api/kpis", async (req, res) => {
  const { rows, source } = await getSalesRows();
  const filtered = filterRows(rows, req.query);
  res.json({
    filters: { region: req.query.region || "All", category: req.query.category || "All" },
    kpis: computeKpis(filtered),
    dataSource: source,
    isSampleData: true,
  });
});

// GET /api/sales?region=East&category=Electronics
app.get("/api/sales", async (req, res) => {
  const { rows, source } = await getSalesRows();
  const filtered = filterRows(rows, req.query);
  res.json({
    filters: { region: req.query.region || "All", category: req.query.category || "All" },
    availableFilters: { regions: REGIONS_LIST, categories: CATEGORIES_LIST },
    summary: computeKpis(filtered),
    trend: monthlyTrend(filtered),
    byCategory: groupBy(filtered, "category"),
    byRegion: groupBy(filtered, "region"),
    bySegment: groupBy(filtered, "customer_segment"),
    data: filtered,
    dataSource: source,
    isSampleData: true,
  });
});

// GET /api/products/top?limit=5&region=East&category=Electronics
app.get("/api/products/top", async (req, res) => {
  const { rows, source } = await getSalesRows();
  const filtered = filterRows(rows, req.query);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 20);
  res.json({
    filters: { region: req.query.region || "All", category: req.query.category || "All" },
    products: topProducts(filtered, limit),
    dataSource: source,
    isSampleData: true,
  });
});

app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.path });
});

app.listen(PORT, () => {
  console.log(`BI Dashboard API listening on port ${PORT}`);
  console.log(
    usingDatabase()
      ? "DATABASE_URL set — reading from Neon Postgres (with sample fallback)."
      : "DATABASE_URL not set — serving in-memory sample data."
  );
});

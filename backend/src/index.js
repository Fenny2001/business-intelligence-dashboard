import "dotenv/config";
import express from "express";
import cors from "cors";
import { getSalesRows, usingDatabase, ensureDatabaseSeeded } from "./db.js";
import { filterRows, computeKpis, monthlyTrend, groupBy, topProducts } from "./analytics.js";
import { REGIONS_LIST, CATEGORIES_LIST } from "./sampleData.js";
import { runAgent } from "./agent.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    name: "Business Intelligence Dashboard with AI Analyst Agent API",
    status: "ok",
    dataNote: "Sample/demo data only — not real company data.",
    endpoints: ["/api/health", "/api/kpis", "/api/sales", "/api/products/top", "POST /api/agent/chat"],
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "business-intelligence-dashboard-api",
    database: usingDatabase() ? "configured (Neon Postgres)" : "not configured — serving in-memory sample data",
    agent: process.env.LLM_API_KEY
      ? `LLM tool-calling enabled (${process.env.LLM_MODEL || "gpt-4o-mini"})`
      : "deterministic agent fallback (set LLM_API_KEY to enable LLM tool-calling)",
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

// POST /api/agent/chat  { "message": "Which region is most profitable?" }
// AI Analyst Agent: plans tool calls, executes them over the data layer,
// and synthesizes a grounded answer. Uses an LLM tool-calling loop when
// LLM_API_KEY is set; otherwise a deterministic agent fallback.
app.post("/api/agent/chat", async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "Field 'message' is required and must be a non-empty string." });
  }
  if (message.length > 1000) {
    return res.status(400).json({ error: "Message is too long (max 1000 characters)." });
  }
  try {
    const { rows, source } = await getSalesRows();
    const result = await runAgent(message, rows, source);
    res.json({ ...result, isSampleData: true });
  } catch (err) {
    console.error("Agent chat failed:", err.message);
    res.status(500).json({ error: "The AI Analyst Agent could not answer that question. Please try again." });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.path });
});

ensureDatabaseSeeded()
  .then((r) => console.log("Database seed check:", JSON.stringify(r)))
  .catch((err) => {
    let target = "unparseable DATABASE_URL";
    try {
      const u = new URL(process.env.DATABASE_URL);
      target = `host=${u.hostname} user=${decodeURIComponent(u.username)} db=${u.pathname.slice(1)} passwordLength=${decodeURIComponent(u.password).length}`;
    } catch { /* keep default */ }
    console.error(`Database seed check failed (serving sample fallback): ${err.message} [${target}]`);
  })
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`BI Dashboard API listening on port ${PORT}`);
      console.log(
        usingDatabase()
          ? "DATABASE_URL set — reading from Neon Postgres (with sample fallback)."
          : "DATABASE_URL not set — serving in-memory sample data."
      );
    });
  });

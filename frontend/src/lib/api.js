import { sampleSales, REGIONS_LIST, CATEGORIES_LIST } from "../data/sampleData.js";
import { filterRows, computeKpis, monthlyTrend, groupBy, topProducts } from "./analytics.js";
import { runClientAgent } from "./agent.js";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

function buildLocalDashboard(region, category) {
  const filtered = filterRows(sampleSales, { region, category });
  return {
    summary: computeKpis(filtered),
    trend: monthlyTrend(filtered),
    byCategory: groupBy(filtered, "category"),
    byRegion: groupBy(filtered, "region"),
    topProducts: topProducts(filtered, 5),
    availableFilters: { regions: REGIONS_LIST, categories: CATEGORIES_LIST },
    dataSource: "bundled-sample-data",
  };
}

/**
 * Loads dashboard data from the Render API when VITE_API_URL is set.
 * Falls back to the bundled sample dataset if the API is not configured
 * or unreachable, so the Netlify demo always shows data.
 */
export async function loadDashboard(region, category) {
  if (!API_BASE) {
    return buildLocalDashboard(region, category);
  }

  const params = new URLSearchParams();
  if (region && region !== "All") params.set("region", region);
  if (category && category !== "All") params.set("category", category);
  const query = params.toString() ? `?${params.toString()}` : "";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const [salesRes, topRes] = await Promise.all([
      fetch(`${API_BASE}/api/sales${query}`, { signal: controller.signal }),
      fetch(`${API_BASE}/api/products/top${query}`, { signal: controller.signal }),
    ]);
    if (!salesRes.ok || !topRes.ok) throw new Error("API request failed");

    const sales = await salesRes.json();
    const top = await topRes.json();

    return {
      summary: sales.summary,
      trend: sales.trend,
      byCategory: sales.byCategory,
      byRegion: sales.byRegion,
      topProducts: top.products,
      availableFilters: sales.availableFilters,
      dataSource: sales.dataSource || "api",
    };
  } catch {
    return buildLocalDashboard(region, category);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Asks the backend AI Analyst Agent (POST /api/agent/chat).
 * Falls back to a client-side agent over bundled sample data when the API
 * is not configured or unreachable, so the Netlify demo always answers.
 */
export async function askAgent(message) {
  if (!API_BASE) return runClientAgent(message);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${API_BASE}/api/agent/chat`, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    if (!res.ok) throw new Error("Agent request failed");
    return await res.json();
  } catch {
    return runClientAgent(message);
  } finally {
    clearTimeout(timeout);
  }
}

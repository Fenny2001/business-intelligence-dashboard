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
 * Auth against the Render API (POST /api/auth/signup|login, GET /api/auth/me).
 * If the API is not configured or unreachable (e.g. local sample mode, or the
 * free Render instance is still waking up), fall back to a clearly-local demo
 * session so the portfolio demo never dead-ends at the login screen:
 * the seeded demo account works, and signups are kept in localStorage only.
 * Real accounts always go through the backend when it is reachable.
 */

export const DEMO_CREDENTIALS = { email: "demo@businessiq.app", password: "demo1234" };

const LOCAL_USERS_KEY = "businessiq_local_users";

function localUsers() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function localSession(user) {
  return { token: `local-demo-${user.email}`, user, local: true };
}

async function authRequest(path, body) {
  if (!API_BASE) throw new Error("no-api");
  const controller = new AbortController();
  // Generous timeout: free Render instances cold-start.
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "Something went wrong. Please try again.");
      err.status = res.status;
      err.fromApi = true;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function login(email, password) {
  try {
    return await authRequest("/api/auth/login", { email, password });
  } catch (err) {
    if (err.fromApi) throw err; // real 401/400 from backend — show it
    // API unreachable: local demo fallback.
    if (email.trim().toLowerCase() === DEMO_CREDENTIALS.email && password === DEMO_CREDENTIALS.password) {
      return localSession({ id: "demo", name: "Demo Owner", email: DEMO_CREDENTIALS.email });
    }
    const found = localUsers().find(
      (u) => u.email === email.trim().toLowerCase() && u.password === password
    );
    if (found) return localSession({ id: found.email, name: found.name, email: found.email });
    throw new Error("Could not reach the server. Try the demo account, or check your connection.");
  }
}

export async function signup(name, email, password) {
  try {
    return await authRequest("/api/auth/signup", { name, email, password });
  } catch (err) {
    if (err.fromApi) throw err;
    const normalized = email.trim().toLowerCase();
    const users = localUsers();
    if (normalized === DEMO_CREDENTIALS.email || users.some((u) => u.email === normalized)) {
      throw new Error("An account with this email already exists. Try logging in.");
    }
    users.push({ name: name.trim(), email: normalized, password });
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
    return localSession({ id: normalized, name: name.trim(), email: normalized });
  }
}

export async function fetchMe(token) {
  if (!API_BASE || !token || token.startsWith("local-demo-")) return null;
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user || null;
  } catch {
    return null;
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

import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import KpiCard from "./components/KpiCard.jsx";
import AgentChat from "./components/AgentChat.jsx";
import { loadDashboard } from "./lib/api.js";

const COLORS = ["#2563eb", "#0ea5e9", "#14b8a6", "#f59e0b", "#8b5cf6", "#ec4899"];

const currency = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);

const number = (value) => new Intl.NumberFormat("en-US").format(value || 0);

const monthLabel = (month) => {
  const [year, m] = String(month).split("-");
  const date = new Date(Number(year), Number(m) - 1, 1);
  return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
};

export default function App() {
  const [region, setRegion] = useState("All");
  const [category, setCategory] = useState("All");
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadDashboard(region, category).then((data) => {
      if (!cancelled) {
        setDashboard(data);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [region, category]);

  const trend = useMemo(
    () =>
      (dashboard?.trend || []).map((point) => ({
        ...point,
        label: monthLabel(point.month),
      })),
    [dashboard]
  );

  const summary = dashboard?.summary || {};
  const regions = dashboard?.availableFilters?.regions || ["North", "South", "East", "West"];
  const categories =
    dashboard?.availableFilters?.categories || [
      "Electronics",
      "Furniture",
      "Office Supplies",
      "Software",
    ];
  const usingApi = dashboard && dashboard.dataSource !== "bundled-sample-data";

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Sales Analytics · Business Intelligence · AI Agent</p>
          <h1>AI Business Intelligence Dashboard</h1>
          <p className="subtitle">
            For small and mid-size businesses that can't afford a full-time data analyst:
            ask questions in plain English and get instant, data-backed answers — instead of
            waiting days for reports or deciding on gut feeling. Built with React,
            Node/Express, Neon Postgres and a tool-calling AI Analyst Agent. Sample/demo data only.
          </p>
        </div>
        <span className={`source-badge ${usingApi ? "live" : "sample"}`}>
          {loading ? "Loading…" : usingApi ? "Live API data" : "Sample data mode"}
        </span>
      </header>

      <section className="problem-banner" aria-label="The problem and how this helps">
        <div>
          <h2>The problem</h2>
          <p>
            Managers collect sales data but wait days for analyst reports — so revenue drops,
            unprofitable regions and demand shifts are spotted too late.
          </p>
        </div>
        <div>
          <h2>How it helps</h2>
          <p>
            <strong>Instant answers</strong> from the AI Analyst Agent,{" "}
            <strong>early warnings</strong> from anomaly detection, and a{" "}
            <strong>next-month forecast</strong> for planning stock and staffing.
          </p>
        </div>
      </section>

      <section className="filters" aria-label="Dashboard filters">
        <label>
          Region
          <select value={region} onChange={(event) => setRegion(event.target.value)}>
            <option value="All">All regions</option>
            {regions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="All">All categories</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="reset-button"
          onClick={() => {
            setRegion("All");
            setCategory("All");
          }}
        >
          Reset filters
        </button>
      </section>

      <section className="kpi-grid" aria-label="Key performance indicators">
        <KpiCard label="Total Revenue" value={currency(summary.totalRevenue)} sublabel="2025 sample orders" accent="#2563eb" />
        <KpiCard label="Total Profit" value={currency(summary.totalProfit)} sublabel={`${summary.profitMargin || 0}% profit margin`} accent="#14b8a6" />
        <KpiCard label="Orders" value={number(summary.totalOrders)} sublabel={`${number(summary.totalUnits)} units sold`} accent="#f59e0b" />
        <KpiCard label="Avg. Order Value" value={currency(summary.avgOrderValue)} sublabel="Revenue per order" accent="#8b5cf6" />
      </section>

      <div className="agent-wrap">
        <AgentChat />
      </div>

      <main className="chart-grid">
        <section className="panel panel-wide">
          <div className="panel-heading">
            <h2>Monthly Sales Trend</h2>
            <p>Revenue and profit by month</p>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={trend} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => `$${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} />
              <Tooltip formatter={(value, name) => [currency(value), name]} />
              <Legend />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#2563eb" strokeWidth={2.5} fill="url(#revenueFill)" />
              <Area type="monotone" dataKey="profit" name="Profit" stroke="#14b8a6" strokeWidth={2.5} fill="#14b8a6" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <h2>Revenue by Category</h2>
            <p>Which categories drive sales</p>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dashboard?.byCategory || []} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={56} />
              <YAxis tickFormatter={(value) => `$${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} />
              <Tooltip formatter={(value, name) => [currency(value), name]} />
              <Bar dataKey="revenue" name="Revenue" radius={[6, 6, 0, 0]}>
                {(dashboard?.byCategory || []).map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <h2>Revenue by Region</h2>
            <p>Regional share of revenue</p>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={dashboard?.byRegion || []}
                dataKey="revenue"
                nameKey="name"
                innerRadius={62}
                outerRadius={98}
                paddingAngle={3}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {(dashboard?.byRegion || []).map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value, name) => [currency(value), name]} />
            </PieChart>
          </ResponsiveContainer>
        </section>

        <section className="panel panel-wide">
          <div className="panel-heading">
            <h2>Top Products</h2>
            <p>Best sellers by revenue for the current filters</p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Orders</th>
                  <th>Units</th>
                  <th>Revenue</th>
                  <th>Profit</th>
                </tr>
              </thead>
              <tbody>
                {(dashboard?.topProducts || []).map((product, index) => (
                  <tr key={product.product}>
                    <td>{index + 1}</td>
                    <td className="product-name">{product.product}</td>
                    <td>{product.category}</td>
                    <td>{number(product.orders)}</td>
                    <td>{number(product.units)}</td>
                    <td>{currency(product.revenue)}</td>
                    <td>{currency(product.profit)}</td>
                  </tr>
                ))}
                {!loading && !(dashboard?.topProducts || []).length ? (
                  <tr>
                    <td colSpan="7" className="empty">No products match the current filters.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer>
        <p>
          Built by <strong>Mihir Sanjeevan Peddi</strong> · React + Vite on Netlify · Node/Express
          API on Render · Neon Postgres · AI Analyst Agent with tool calling (optional LLM,
          deterministic fallback). Agent suggestions are informational only, not financial advice.
        </p>
        <p className="disclaimer">
          All figures shown are synthetic sample/demo data generated for this portfolio project.
          They do not represent any real company, customer, or transaction.
        </p>
      </footer>
    </div>
  );
}

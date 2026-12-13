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
import KpiCard from "./KpiCard.jsx";
import AgentChat from "./AgentChat.jsx";
import { Reveal } from "./Landing.jsx";
import { loadDashboard } from "../lib/api.js";

const COLORS = ["#f5a623", "#2dd4bf", "#f3ead8", "#fb7185", "#a78bfa", "#38bdf8"];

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

const chartTick = { fill: "#9a917f", fontSize: 12 };
const tooltipStyle = {
  background: "#171410",
  border: "1px solid rgba(245,166,35,.35)",
  borderRadius: 10,
  color: "#f3ead8",
};

export default function Dashboard({ user, go, onLogout }) {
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
  const firstName = (user?.name || "there").split(" ")[0];

  return (
    <div className="dashboard">
      <div className="glow glow-a" aria-hidden="true" />

      <nav className="nav dash-nav">
        <button className="wordmark as-button" onClick={() => go("landing")}>
          Business<em>IQ</em>
          <small>Analyst desk</small>
        </button>
        <div className="dash-user">
          <span className={`source-badge ${usingApi ? "live" : "sample"}`}>
            {loading ? "Loading…" : usingApi ? "● Live API data" : "Sample data mode"}
          </span>
          <span className="user-chip" title={user?.email}>
            <span className="avatar">{firstName.slice(0, 1).toUpperCase()}</span>
            {user?.email}
          </span>
          <button className="btn btn-ghost" onClick={onLogout}>
            Log out
          </button>
        </div>
      </nav>

      <header className="dash-head">
        <p className="kicker">
          <span className="kicker-line" /> № 01 — Your business, at a glance
        </p>
        <h1>
          Morning, <em>{firstName}.</em>
          <br />
          Here's what the numbers say.
        </h1>
        <p className="lede">
          Sales performance across regions and categories, with an AI Analyst below for
          the questions a chart can't answer. Figures are synthetic sample data for this
          demo.
        </p>
      </header>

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
        <KpiCard label="Total Revenue" value={currency(summary.totalRevenue)} sublabel="2025 sample orders" accent="#f5a623" />
        <KpiCard label="Total Profit" value={currency(summary.totalProfit)} sublabel={`${summary.profitMargin || 0}% profit margin`} accent="#2dd4bf" />
        <KpiCard label="Orders" value={number(summary.totalOrders)} sublabel={`${number(summary.totalUnits)} units sold`} accent="#f3ead8" />
        <KpiCard label="Avg. Order Value" value={currency(summary.avgOrderValue)} sublabel="Revenue per order" accent="#fb7185" />
      </section>

      <Reveal className="agent-wrap">
        <AgentChat />
      </Reveal>

      <main className="chart-grid">
        <Reveal className="panel panel-wide">
          <div className="panel-heading">
            <p className="panel-label">№ 02 — Trend</p>
            <h2>Monthly sales</h2>
            <p>Revenue and profit by month</p>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={trend} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f5a623" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#f5a623" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(243,234,216,.08)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={chartTick} />
              <YAxis tickFormatter={(value) => `$${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} tick={chartTick} />
              <Tooltip formatter={(value, name) => [currency(value), name]} contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ color: "#cbbfa5" }} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#f5a623" strokeWidth={2.5} fill="url(#revenueFill)" />
              <Area type="monotone" dataKey="profit" name="Profit" stroke="#2dd4bf" strokeWidth={2.5} fill="#2dd4bf" fillOpacity={0.1} />
            </AreaChart>
          </ResponsiveContainer>
        </Reveal>

        <Reveal className="panel" delay={80}>
          <div className="panel-heading">
            <p className="panel-label">№ 03 — Categories</p>
            <h2>Revenue by category</h2>
            <p>Which categories drive sales</p>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dashboard?.byCategory || []} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(243,234,216,.08)" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={56} tick={chartTick} />
              <YAxis tickFormatter={(value) => `$${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} tick={chartTick} />
              <Tooltip formatter={(value, name) => [currency(value), name]} contentStyle={tooltipStyle} cursor={{ fill: "rgba(245,166,35,.06)" }} />
              <Bar dataKey="revenue" name="Revenue" radius={[6, 6, 0, 0]}>
                {(dashboard?.byCategory || []).map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Reveal>

        <Reveal className="panel" delay={140}>
          <div className="panel-heading">
            <p className="panel-label">№ 04 — Regions</p>
            <h2>Revenue by region</h2>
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
                stroke="#100e0b"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {(dashboard?.byRegion || []).map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value, name) => [currency(value), name]} contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </Reveal>

        <Reveal className="panel panel-wide">
          <div className="panel-heading">
            <p className="panel-label">№ 05 — Products</p>
            <h2>Top products</h2>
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
        </Reveal>
      </main>

      <footer className="footer">
        <span className="wordmark small">
          Business<em>IQ</em>
        </span>
        <p>
          Built by <strong>Mihir Sanjeevan Peddi</strong> · React on Netlify · Express API
          on Render · Neon Postgres · Tool-calling AI Analyst (optional LLM, deterministic
          fallback). All figures are synthetic sample data; agent suggestions are
          informational only, not financial advice.
        </p>
      </footer>
    </div>
  );
}

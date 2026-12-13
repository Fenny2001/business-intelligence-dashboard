// Client-side AI Analyst fallback.
// Used only when the backend API is unreachable (e.g. Netlify demo before
// Render is deployed). Runs the same tool logic over bundled sample data
// and labels itself honestly as "client-fallback" — no LLM is involved.

import { sampleSales } from "../data/sampleData.js";
import { computeKpis, monthlyTrend, groupBy, topProducts } from "./analytics.js";

const money = (n) =>
  "$" + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
const round2 = (n) => Math.round(n * 100) / 100;

function withMargin(groups) {
  return groups.map((g) => ({
    ...g,
    profitMargin: g.revenue ? round2((g.profit / g.revenue) * 100) : 0,
  }));
}

function forecast(trend) {
  const n = trend.length;
  const meanX = (n - 1) / 2;
  const meanY = trend.reduce((s, t) => s + t.revenue, 0) / n;
  let num = 0;
  let den = 0;
  trend.forEach((t, i) => {
    num += (i - meanX) * (t.revenue - meanY);
    den += (i - meanX) ** 2;
  });
  const slope = den ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const [y, m] = trend[n - 1].month.split("-").map(Number);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  return {
    forecastMonth: next,
    forecastRevenue: Math.max(0, intercept + slope * n),
    lastMonth: trend[n - 1].month,
    lastMonthRevenue: trend[n - 1].revenue,
    slope,
  };
}

function anomalies(trend) {
  const mean = trend.reduce((s, t) => s + t.revenue, 0) / trend.length;
  const std = Math.sqrt(
    trend.reduce((s, t) => s + (t.revenue - mean) ** 2, 0) / trend.length
  );
  return {
    mean,
    flagged: trend
      .map((t) => ({ ...t, z: std ? round2((t.revenue - mean) / std) : 0 }))
      .filter((t) => Math.abs(t.z) >= 1.5),
    peak: trend.reduce((a, b) => (b.revenue > a.revenue ? b : a)),
    trough: trend.reduce((a, b) => (b.revenue < a.revenue ? b : a)),
  };
}

export const AGENT_SUGGESTIONS = [
  "Where are we losing money?",
  "What should I focus on this month?",
  "Any warning signs in sales?",
  "Forecast next month and tell me how to prepare",
  "Which region is most profitable?",
  "Summarize performance for an executive",
];

export function runClientAgent(message) {
  const q = message.toLowerCase();
  const kpis = computeKpis(sampleSales);
  const regions = withMargin(groupBy(sampleSales, "region"));
  const categories = withMargin(groupBy(sampleSales, "category"));
  const top = topProducts(sampleSales, 5);
  const trend = monthlyTrend(sampleSales);
  const toolsUsed = [];
  const parts = [];
  const use = (tool, summary) => toolsUsed.push({ tool, args: {}, summary });

  const worstRegion = [...regions].sort((a, b) => a.profitMargin - b.profitMargin)[0];
  const bestRegion = [...regions].sort((a, b) => b.profit - a.profit)[0];
  const worstCategory = [...categories].sort((a, b) => a.profitMargin - b.profitMargin)[0];

  if (/losing|loss|leak|unprofitable|margin/.test(q)) {
    use("get_region_breakdown", `Lowest-margin region: ${worstRegion.name} ${worstRegion.profitMargin}%`);
    use("get_category_breakdown", `Lowest-margin category: ${worstCategory.name} ${worstCategory.profitMargin}%`);
    parts.push(
      `Nothing is loss-making overall (${money(kpis.totalProfit)} profit, ${kpis.profitMargin}% margin), but margin leaks in ${worstRegion.name} (${worstRegion.profitMargin}% margin on ${money(worstRegion.revenue)} revenue) and in ${worstCategory.name} (${worstCategory.profitMargin}% margin). Suggestion: review pricing, discounts and delivery costs in ${worstRegion.name} first — small margin gains there move total profit fastest.`
    );
  }
  if (/focus|priorit|this month|action|should i do/.test(q)) {
    use("get_kpis", `Revenue ${money(kpis.totalRevenue)}, margin ${kpis.profitMargin}%`);
    use("get_top_products", `Top product: ${top[0].product} ${money(top[0].revenue)}`);
    use("get_region_breakdown", `Most profitable region: ${bestRegion.name}`);
    parts.push(
      `Focus on three things: protect ${top[0].product}, your top earner at ${money(top[0].revenue)} (keep it stocked and promoted); copy what works in ${bestRegion.name}, your most profitable region at ${money(bestRegion.profit)} profit; and investigate ${worstRegion.name}'s lower ${worstRegion.profitMargin}% margin. Suggestion: start with the top-product stock/promotion check today — it defends the biggest revenue line.`
    );
  }
  if (/warning|anomal|risk|drop|declin|problem/.test(q)) {
    const a = anomalies(trend);
    use("detect_anomalies", `Peak ${a.peak.month}, trough ${a.trough.month}, mean ${money(a.mean)}`);
    parts.push(
      a.flagged.length
        ? `Warning sign: ${a.flagged.map((f) => `${f.month} revenue ${money(f.revenue)} (z=${f.z})`).join("; ")} versus mean monthly revenue ${money(a.mean)}. Suggestion: check what changed that month — stock, pricing, or a lost customer — before it repeats.`
        : `No statistical outliers (|z| ≥ 1.5) versus mean monthly revenue ${money(a.mean)}. Still, revenue fell from a peak of ${money(a.peak.revenue)} in ${a.peak.month} to ${money(a.trough.revenue)} in ${a.trough.month}. Suggestion: watch the next month closely and compare it with the forecast.`
    );
  }
  if (/forecast|predict|next month|prepare|plan/.test(q)) {
    const f = forecast(trend);
    use("forecast_next_month", `Forecast ${f.forecastMonth}: ${money(f.forecastRevenue)}`);
    parts.push(
      `Basic linear-trend forecast for ${f.forecastMonth}: about ${money(f.forecastRevenue)}, versus ${money(f.lastMonthRevenue)} in ${f.lastMonth}. Suggestion: plan inventory and staffing around that level, keep extra stock of ${top[0].product}, and treat this as a directional estimate — it ignores seasonality.`
    );
  }
  if (/region|profitable/.test(q) && !parts.length) {
    use("get_region_breakdown", regions.map((r) => `${r.name} ${money(r.revenue)}`).join(", "));
    parts.push(
      `${bestRegion.name} is most profitable with ${money(bestRegion.profit)} profit on ${money(bestRegion.revenue)} revenue (${bestRegion.profitMargin}% margin). Suggestion: document what ${bestRegion.name} does differently and test it in ${worstRegion.name}.`
    );
  }
  if (!parts.length) {
    use("get_kpis", `Revenue ${money(kpis.totalRevenue)}, profit ${money(kpis.totalProfit)}`);
    use("get_category_breakdown", `Top category: ${categories[0].name} ${money(categories[0].revenue)}`);
    use("get_top_products", `Top product: ${top[0].product} ${money(top[0].revenue)}`);
    parts.push(
      `Executive summary: revenue ${money(kpis.totalRevenue)}, profit ${money(kpis.totalProfit)} (${kpis.profitMargin}% margin) across ${kpis.totalOrders} orders. ${categories[0].name} is the largest category at ${money(categories[0].revenue)} and ${top[0].product} the top product at ${money(top[0].revenue)}. Suggestion: protect the top product's availability and review the lowest-margin region (${worstRegion.name}, ${worstRegion.profitMargin}%). Figures are sample/demo data.`
    );
  }

  return {
    answer: parts.join(" "),
    toolsUsed,
    dataSource: "bundled-sample-data",
    mode: "client-fallback",
    suggestions: AGENT_SUGGESTIONS,
  };
}

// AI Analyst Agent
// ----------------
// A tool-calling agent over the sales analytics layer.
//
// How it works:
//   1. PLAN    — decide which tools are needed to answer the question.
//   2. ACT     — execute those tools against the real data layer
//                (Neon Postgres when configured, sample data otherwise).
//   3. OBSERVE — collect the tool results.
//   4. ANSWER  — synthesize a concise answer grounded ONLY in tool results.
//
// Two modes:
//   - "llm"            : LLM_API_KEY is set. An OpenAI-compatible model
//                        drives a real function/tool-calling loop (it picks
//                        tools, we execute them, results go back to the
//                        model, repeat until it answers).
//   - "agent-fallback" : no key (or the LLM call fails). Deterministic
//                        intent-based planning + templated synthesis, so
//                        the public demo works with no key and no cost.
//
// Numbers in answers always come from tool execution — never from the
// model's memory — which is the core grounding / anti-hallucination design.

import {
  filterRows,
  computeKpis,
  monthlyTrend,
  groupBy,
  topProducts,
} from "./analytics.js";

const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) =>
  "$" + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
const pct = (n) => `${round2(n)}%`;

function withMargin(groups) {
  return groups.map((g) => ({
    ...g,
    profitMargin: g.revenue ? round2((g.profit / g.revenue) * 100) : 0,
  }));
}

function nextMonthLabel(month) {
  const [y, m] = String(month).split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 1)); // m is 1-based here => next month
  return d.toISOString().slice(0, 7);
}

/** Linear-regression forecast of next month's revenue from monthly trend. */
export function forecastNextMonth(trend) {
  const n = trend.length;
  if (n < 2) return { error: "Not enough monthly data to forecast." };
  const xs = trend.map((_, i) => i);
  const ys = trend.map((t) => t.revenue);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const predicted = Math.max(0, intercept + slope * n);
  // R² as a simple goodness-of-fit signal.
  const ssTot = ys.reduce((s, y) => s + (y - meanY) ** 2, 0);
  const ssRes = ys.reduce((s, y, i) => s + (y - (intercept + slope * xs[i])) ** 2, 0);
  const r2 = ssTot ? round2(1 - ssRes / ssTot) : 0;
  return {
    method: "ordinary least squares linear trend on monthly revenue",
    monthsUsed: n,
    lastMonth: trend[n - 1].month,
    lastMonthRevenue: trend[n - 1].revenue,
    forecastMonth: nextMonthLabel(trend[n - 1].month),
    forecastRevenue: round2(predicted),
    monthlySlope: round2(slope),
    r2,
    note: "Basic statistical forecast only — it ignores seasonality and external factors, so treat it as a directional estimate, not a guarantee.",
  };
}

/** Z-score anomaly detection over monthly revenue and category margins. */
export function detectAnomalies(rows) {
  const trend = monthlyTrend(rows);
  const revenues = trend.map((t) => t.revenue);
  const mean = revenues.reduce((a, b) => a + b, 0) / (revenues.length || 1);
  const variance =
    revenues.reduce((s, v) => s + (v - mean) ** 2, 0) / (revenues.length || 1);
  const stdDev = Math.sqrt(variance);
  const monthlyAnomalies = trend
    .map((t) => ({
      month: t.month,
      revenue: t.revenue,
      zScore: stdDev ? round2((t.revenue - mean) / stdDev) : 0,
    }))
    .filter((t) => Math.abs(t.zScore) >= 1.5)
    .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

  const categories = withMargin(groupBy(rows, "category"));
  const margins = categories.map((c) => c.profitMargin);
  const marginMean = margins.reduce((a, b) => a + b, 0) / (margins.length || 1);
  const marginStd = Math.sqrt(
    margins.reduce((s, v) => s + (v - marginMean) ** 2, 0) / (margins.length || 1)
  );
  const categoryAnomalies = categories
    .map((c) => ({
      category: c.name,
      profitMargin: c.profitMargin,
      zScore: marginStd ? round2((c.profitMargin - marginMean) / marginStd) : 0,
    }))
    .filter((c) => Math.abs(c.zScore) >= 1.5);

  return {
    method: "z-score vs mean (|z| >= 1.5 flagged)",
    monthlyRevenueMean: round2(mean),
    monthlyRevenueStdDev: round2(stdDev),
    monthlyAnomalies,
    categoryMarginMean: round2(marginMean),
    categoryAnomalies,
    peakMonth: trend.reduce((a, b) => (b.revenue > a.revenue ? b : a), trend[0] || {}),
    troughMonth: trend.reduce((a, b) => (b.revenue < a.revenue ? b : a), trend[0] || {}),
  };
}

/**
 * Tool registry. Each tool is a pure function over sales rows plus a
 * human-readable summary used in the UI "Agent steps" view.
 */
export function createTools(rows) {
  return {
    get_kpis: {
      description:
        "Get headline KPIs: total revenue, profit, profit margin, orders, units, average order value. Optionally filter by region and/or category.",
      parameters: {
        type: "object",
        properties: {
          region: { type: "string", enum: ["North", "South", "East", "West"] },
          category: {
            type: "string",
            enum: ["Electronics", "Furniture", "Office Supplies", "Software"],
          },
        },
      },
      run: (args = {}) => computeKpis(filterRows(rows, args)),
      summarize: (r, args = {}) =>
        `KPIs${args.region ? ` for ${args.region}` : ""}${args.category ? ` / ${args.category}` : ""}: revenue ${money(r.totalRevenue)}, profit ${money(r.totalProfit)} (${pct(r.profitMargin)} margin), ${r.totalOrders} orders.`,
    },
    get_sales_trend: {
      description: "Get monthly revenue, profit, orders and units across the year.",
      parameters: { type: "object", properties: {} },
      run: () => monthlyTrend(rows),
      summarize: (r) =>
        r.length
          ? `Monthly trend: ${r.length} months, peak ${r.reduce((a, b) => (b.revenue > a.revenue ? b : a)).month}, latest ${r[r.length - 1].month} at ${money(r[r.length - 1].revenue)}.`
          : "Monthly trend: no data.",
    },
    get_category_breakdown: {
      description: "Get revenue, profit, margin, orders and units grouped by product category.",
      parameters: { type: "object", properties: {} },
      run: () => withMargin(groupBy(rows, "category")),
      summarize: (r) =>
        `Category breakdown: ${r.map((c) => `${c.name} ${money(c.revenue)}`).join(", ")}.`,
    },
    get_region_breakdown: {
      description: "Get revenue, profit, margin, orders and units grouped by sales region.",
      parameters: { type: "object", properties: {} },
      run: () => withMargin(groupBy(rows, "region")),
      summarize: (r) =>
        `Region breakdown: ${r.map((c) => `${c.name} ${money(c.revenue)} (${pct(c.profitMargin)} margin)`).join(", ")}.`,
    },
    get_top_products: {
      description: "Get the top products ranked by revenue.",
      parameters: {
        type: "object",
        properties: { limit: { type: "integer", minimum: 1, maximum: 10 } },
      },
      run: (args = {}) =>
        topProducts(rows, Math.min(Math.max(parseInt(args.limit, 10) || 5, 1), 10)),
      summarize: (r) =>
        `Top products: ${r.map((p) => `${p.product} ${money(p.revenue)}`).join(", ")}.`,
    },
    forecast_next_month: {
      description:
        "Forecast next month's revenue with a linear-trend (OLS) model over monthly revenue. Returns the forecast, slope and R-squared.",
      parameters: { type: "object", properties: {} },
      run: () => forecastNextMonth(monthlyTrend(rows)),
      summarize: (r) =>
        r.error
          ? `Forecast unavailable: ${r.error}`
          : `Forecast for ${r.forecastMonth}: ${money(r.forecastRevenue)} (slope ${money(r.monthlySlope)}/month, R² ${r.r2}).`,
    },
    detect_anomalies: {
      description:
        "Detect anomalous months (monthly revenue z-score) and categories (margin z-score), plus peak and trough months.",
      parameters: { type: "object", properties: {} },
      run: () => detectAnomalies(rows),
      summarize: (r) =>
        r.monthlyAnomalies.length
          ? `Anomalies: ${r.monthlyAnomalies.map((a) => `${a.month} z=${a.zScore}`).join(", ")}; peak ${r.peakMonth.month}, trough ${r.troughMonth.month}.`
          : `No months beyond |z| >= 1.5; peak ${r.peakMonth.month} (${money(r.peakMonth.revenue)}), trough ${r.troughMonth.month} (${money(r.troughMonth.revenue)}).`,
    },
  };
}

const SUGGESTIONS = [
  "Where are we losing money?",
  "What should I focus on this month?",
  "Any warning signs in sales?",
  "Forecast next month and tell me how to prepare",
  "Which region is most profitable?",
  "Summarize performance for an executive",
];

/** Deterministic intent-based planner used when no LLM is configured. */
export function planTools(message) {
  const q = message.toLowerCase();
  const plan = [];
  const add = (tool, args = {}) => {
    if (!plan.some((p) => p.tool === tool)) plan.push({ tool, args });
  };

  const region = ["north", "south", "east", "west"].find((r) =>
    new RegExp(`\\b${r}\\b`).test(q)
  );
  const category = ["electronics", "furniture", "office supplies", "software"].find((c) =>
    q.includes(c)
  );
  const filters = {
    ...(region ? { region: region[0].toUpperCase() + region.slice(1) } : {}),
    ...(category
      ? { category: category.replace(/\b\w/g, (ch) => ch.toUpperCase()) }
      : {}),
  };

  if (/forecast|predict|next month|future|projection|prepare|plan/.test(q)) {
    add("get_sales_trend");
    add("forecast_next_month");
  }
  if (/anomal|outlier|unusual|spike|dip|drop|peak|trough|worst|best month|warning|risk|declin/.test(q)) {
    add("detect_anomalies");
    add("get_sales_trend");
  }
  if (/region|regional|north|south|east|west|geograph/.test(q)) add("get_region_breakdown");
  if (/categor|segment|electronics|furniture|software|office supplies/.test(q))
    add("get_category_breakdown");
  if (/product|best.?sell|top/.test(q)) add("get_top_products", { limit: 5 });
  if (/trend|month|growth|over time|season/.test(q)) add("get_sales_trend");
  if (/executive|summary|summarize|overview|performance|how (are|is) (we|sales|business)|focus|priorit|this month|losing|loss|leak|unprofitable/.test(q)) {
    add("get_kpis");
    add("get_region_breakdown");
    add("get_category_breakdown");
    add("get_top_products", { limit: 3 });
  }
  if (/profit|margin|revenue|sales|orders|kpi|total/.test(q)) add("get_kpis", filters);
  if (!plan.length) {
    add("get_kpis", filters);
    add("get_category_breakdown");
  }
  return plan.slice(0, 5);
}

/** Templated, grounded synthesis from executed tool results. */
export function synthesizeFallback(message, executed) {
  const byTool = Object.fromEntries(executed.map((e) => [e.tool, e.result]));
  const q = message.toLowerCase();
  const parts = [];

  if (/losing|loss|leak|unprofitable/.test(q) && byTool.get_kpis) {
    parts.push(
      byTool.get_kpis.totalProfit >= 0
        ? `Nothing is loss-making overall — profit is ${money(byTool.get_kpis.totalProfit)} (${pct(byTool.get_kpis.profitMargin)} margin) — but margin leaks are where money is left on the table.`
        : `The business is loss-making overall: profit is ${money(byTool.get_kpis.totalProfit)}.`
    );
  }

  if (byTool.forecast_next_month && !byTool.forecast_next_month.error) {
    const f = byTool.forecast_next_month;
    parts.push(
      `Basic linear-trend forecast: revenue for ${f.forecastMonth} is projected at about ${money(f.forecastRevenue)}, versus ${money(f.lastMonthRevenue)} in ${f.lastMonth}. The trend slope is ${money(f.monthlySlope)} per month with R² ${f.r2} over ${f.monthsUsed} months. ${f.note}`
    );
  }
  if (byTool.detect_anomalies) {
    const a = byTool.detect_anomalies;
    if (a.monthlyAnomalies.length) {
      parts.push(
        `Anomalous month(s) (|z| ≥ 1.5 vs mean monthly revenue ${money(a.monthlyRevenueMean)}): ${a.monthlyAnomalies
          .map((m) => `${m.month} at ${money(m.revenue)} (z=${m.zScore})`)
          .join("; ")}.`
      );
    } else {
      parts.push(
        `No month is a statistical outlier (|z| ≥ 1.5) against mean monthly revenue of ${money(a.monthlyRevenueMean)} (std dev ${money(a.monthlyRevenueStdDev)}). The peak was ${a.peakMonth.month} at ${money(a.peakMonth.revenue)} and the trough was ${a.troughMonth.month} at ${money(a.troughMonth.revenue)}, so the swing is seasonal-looking rather than anomalous.`
      );
    }
    if (a.categoryAnomalies.length) {
      parts.push(
        `Category margin outlier(s): ${a.categoryAnomalies
          .map((c) => `${c.category} at ${pct(c.profitMargin)} margin (z=${c.zScore})`)
          .join("; ")}.`
      );
    }
  }
  if (byTool.get_region_breakdown) {
    const regions = byTool.get_region_breakdown;
    const byProfit = [...regions].sort((a, b) => b.profit - a.profit)[0];
    const byMargin = [...regions].sort((a, b) => b.profitMargin - a.profitMargin)[0];
    const byRevenue = regions[0];
    if (/profit/.test(q)) {
      parts.push(
        `${byProfit.name} is the most profitable region in absolute terms with ${money(byProfit.profit)} profit on ${money(byProfit.revenue)} revenue (${pct(byProfit.profitMargin)} margin, ${byProfit.orders} orders). By margin, ${byMargin.name} leads at ${pct(byMargin.profitMargin)}. Full ranking by revenue: ${regions
          .map((r) => `${r.name} ${money(r.revenue)}`)
          .join(", ")}.`
      );
    } else {
      parts.push(
        `${byRevenue.name} leads on revenue at ${money(byRevenue.revenue)} (${money(byRevenue.profit)} profit, ${pct(byRevenue.profitMargin)} margin). Ranking: ${regions
          .map((r) => `${r.name} ${money(r.revenue)}`)
          .join(", ")}.`
      );
    }
  }
  if (byTool.get_category_breakdown && !/executive|summary|summarize/.test(q)) {
    const cats = byTool.get_category_breakdown;
    const total = cats.reduce((s, c) => s + c.revenue, 0);
    parts.push(
      `${cats[0].name} drives the most revenue: ${money(cats[0].revenue)} (${pct((cats[0].revenue / total) * 100)} of sales, ${pct(cats[0].profitMargin)} margin). Then ${cats
        .slice(1)
        .map((c) => `${c.name} ${money(c.revenue)}`)
        .join(", ")}.`
    );
  }
  if (byTool.get_top_products) {
    const top = byTool.get_top_products;
    parts.push(
      `Top product${top.length > 1 ? "s" : ""} by revenue: ${top
        .map((p, i) => `${i + 1}. ${p.product} (${p.category}) ${money(p.revenue)} from ${p.orders} orders`)
        .join("; ")}.`
    );
  }
  if (byTool.get_kpis) {
    const k = byTool.get_kpis;
    const lead = /executive|summary|summarize|overview/.test(q)
      ? "Executive summary: "
      : "";
    parts.splice(parts.length ? 1 : 0, 0,
      `${lead}Total revenue is ${money(k.totalRevenue)} with ${money(k.totalProfit)} profit (${pct(k.profitMargin)} margin) across ${k.totalOrders} orders and ${k.totalUnits.toLocaleString()} units; average order value is ${money(k.avgOrderValue)}.`
    );
    if (/executive|summary|summarize|overview/.test(q) && byTool.get_category_breakdown) {
      const cats = byTool.get_category_breakdown;
      parts.push(
        `${cats[0].name} is the largest category at ${money(cats[0].revenue)}. Note: all figures are from the sample/demo dataset.`
      );
    }
  }
  if (byTool.get_sales_trend && !byTool.forecast_next_month && !byTool.detect_anomalies) {
    const t = byTool.get_sales_trend;
    const peak = t.reduce((a, b) => (b.revenue > a.revenue ? b : a), t[0]);
    parts.push(
      `Monthly revenue peaked in ${peak.month} at ${money(peak.revenue)} and the latest month (${t[t.length - 1].month}) was ${money(t[t.length - 1].revenue)}.`
    );
  }

  // Practical next action for a busy manager — grounded in tool results
  // and clearly labelled as a suggestion, not financial advice.
  const regions = byTool.get_region_breakdown;
  const cats = byTool.get_category_breakdown;
  const top = byTool.get_top_products;
  if (/losing|loss|leak|unprofitable/.test(q) && regions && cats) {
    const worstRegion = [...regions].sort((a, b) => a.profitMargin - b.profitMargin)[0];
    const worstCat = [...cats].sort((a, b) => a.profitMargin - b.profitMargin)[0];
    parts.push(
      `Suggestion: investigate margin leaks first in ${worstRegion.name} (${pct(worstRegion.profitMargin)} margin) and ${worstCat.name} (${pct(worstCat.profitMargin)} margin) — check pricing, discounts and delivery costs there before cutting elsewhere.`
    );
  } else if (/focus|priorit|this month/.test(q) && top && regions) {
    const worstRegion = [...regions].sort((a, b) => a.profitMargin - b.profitMargin)[0];
    parts.push(
      `Suggestion: this month, keep ${top[0].product} stocked and promoted (it earns ${money(top[0].revenue)}), and spend one focused session on why ${worstRegion.name}'s margin is only ${pct(worstRegion.profitMargin)}.`
    );
  } else if (byTool.forecast_next_month && !byTool.forecast_next_month.error) {
    parts.push(
      "Suggestion: plan inventory and staffing around the forecast level, with buffer stock for your top sellers, and re-check actuals mid-month."
    );
  } else if (byTool.detect_anomalies) {
    parts.push(
      "Suggestion: treat any flagged or trough month as an early warning — check stock levels, pricing changes and large-customer activity for that period."
    );
  } else if (regions) {
    const worstRegion = [...regions].sort((a, b) => a.profitMargin - b.profitMargin)[0];
    parts.push(
      `Suggestion: compare ${worstRegion.name} (${pct(worstRegion.profitMargin)} margin) against your best region and test one change — pricing, product mix, or promotion — there first.`
    );
  } else if (top) {
    parts.push(
      `Suggestion: make sure ${top[0].product} never goes out of stock; it is your biggest revenue line.`
    );
  }

  return parts.join(" ") || "I could not find relevant data for that question in the sample dataset.";
}

async function callLlm(messages, tools) {
  const baseUrl = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL || "gpt-4o-mini";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages,
        tools,
        tool_choice: "auto",
        temperature: 0.2,
      }),
    });
    if (!res.ok) throw new Error(`LLM request failed (${res.status})`);
    const data = await res.json();
    return data.choices?.[0]?.message;
  } finally {
    clearTimeout(timeout);
  }
}

/** Real LLM tool-calling loop: model plans, we execute, model observes. */
async function runLlmAgent(message, tools) {
  const toolSchemas = Object.entries(tools).map(([name, tool]) => ({
    type: "function",
    function: { name, description: tool.description, parameters: tool.parameters },
  }));
  const messages = [
    {
      role: "system",
      content:
        "You are an AI Analyst Agent helping a small/mid-size business manager who has no full-time data analyst. Data is SAMPLE/DEMO data. " +
        "You must call tools to get every number you cite; never invent figures. " +
        "Answer concisely (under 180 words), cite the exact numbers from tool results, " +
        "end with one practical next action labelled 'Suggestion:' grounded in the tool results, " +
        "and note forecasts are basic linear-trend estimates. Mention the data is sample/demo data if summarizing overall performance.",
    },
    { role: "user", content: message },
  ];
  const executed = [];

  for (let step = 0; step < 4; step++) {
    const reply = await callLlm(messages, toolSchemas);
    if (!reply) throw new Error("Empty LLM response");
    const toolCalls = reply.tool_calls || [];
    if (!toolCalls.length) {
      if (!executed.length) throw new Error("LLM answered without tools");
      return { answer: reply.content?.trim(), executed };
    }
    messages.push(reply);
    for (const call of toolCalls) {
      const name = call.function?.name;
      const tool = tools[name];
      let args = {};
      try {
        args = JSON.parse(call.function?.arguments || "{}");
      } catch {
        args = {};
      }
      const result = tool ? tool.run(args) : { error: `Unknown tool: ${name}` };
      if (tool) {
        executed.push({ tool: name, args, result, summary: tool.summarize(result, args) });
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }
  throw new Error("Agent exceeded maximum tool-calling steps");
}

/**
 * Main entry point. `rows`/`dataSource` come from the existing data layer
 * (Neon or sample fallback), so the agent always answers from live data.
 */
export async function runAgent(message, rows, dataSource) {
  const tools = createTools(rows);

  if (process.env.LLM_API_KEY) {
    try {
      const { answer, executed } = await runLlmAgent(message, tools);
      if (answer) {
        return {
          answer,
          toolsUsed: executed.map(({ tool, args, summary }) => ({ tool, args, summary })),
          dataSource,
          mode: "llm",
          suggestions: SUGGESTIONS,
        };
      }
    } catch (err) {
      console.error("LLM agent failed, using deterministic fallback:", err.message);
    }
  }

  const plan = planTools(message);
  const executed = plan.map(({ tool, args }) => {
    const result = tools[tool].run(args);
    return { tool, args, result, summary: tools[tool].summarize(result, args) };
  });
  return {
    answer: synthesizeFallback(message, executed),
    toolsUsed: executed.map(({ tool, args, summary }) => ({ tool, args, summary })),
    dataSource,
    mode: "agent-fallback",
    suggestions: SUGGESTIONS,
  };
}

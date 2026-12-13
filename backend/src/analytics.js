// Aggregation helpers shared by the API endpoints.
// Rows are plain objects: { order_date, region, category, product,
// customer_segment, units, revenue, profit }.

export function filterRows(rows, { region, category } = {}) {
  return rows.filter((row) => {
    if (region && region !== "All" && row.region !== region) return false;
    if (category && category !== "All" && row.category !== category) return false;
    return true;
  });
}

const round2 = (n) => Math.round(n * 100) / 100;

export function computeKpis(rows) {
  const totalRevenue = rows.reduce((sum, r) => sum + Number(r.revenue), 0);
  const totalProfit = rows.reduce((sum, r) => sum + Number(r.profit), 0);
  const totalUnits = rows.reduce((sum, r) => sum + Number(r.units), 0);
  const totalOrders = rows.length;

  return {
    totalRevenue: round2(totalRevenue),
    totalProfit: round2(totalProfit),
    totalOrders,
    totalUnits,
    avgOrderValue: totalOrders ? round2(totalRevenue / totalOrders) : 0,
    profitMargin: totalRevenue ? round2((totalProfit / totalRevenue) * 100) : 0,
  };
}

export function monthlyTrend(rows) {
  const byMonth = new Map();
  for (const row of rows) {
    const month = String(row.order_date).slice(0, 7); // YYYY-MM
    const entry = byMonth.get(month) || { month, revenue: 0, profit: 0, orders: 0, units: 0 };
    entry.revenue += Number(row.revenue);
    entry.profit += Number(row.profit);
    entry.orders += 1;
    entry.units += Number(row.units);
    byMonth.set(month, entry);
  }
  return [...byMonth.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((e) => ({ ...e, revenue: round2(e.revenue), profit: round2(e.profit) }));
}

export function groupBy(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const name = row[key];
    const entry = groups.get(name) || { name, revenue: 0, profit: 0, orders: 0, units: 0 };
    entry.revenue += Number(row.revenue);
    entry.profit += Number(row.profit);
    entry.orders += 1;
    entry.units += Number(row.units);
    groups.set(name, entry);
  }
  return [...groups.values()]
    .map((e) => ({ ...e, revenue: round2(e.revenue), profit: round2(e.profit) }))
    .sort((a, b) => b.revenue - a.revenue);
}

export function topProducts(rows, limit = 5) {
  const groups = new Map();
  for (const row of rows) {
    const entry =
      groups.get(row.product) ||
      { product: row.product, category: row.category, revenue: 0, profit: 0, orders: 0, units: 0 };
    entry.revenue += Number(row.revenue);
    entry.profit += Number(row.profit);
    entry.orders += 1;
    entry.units += Number(row.units);
    groups.set(row.product, entry);
  }
  return [...groups.values()]
    .map((e) => ({ ...e, revenue: round2(e.revenue), profit: round2(e.profit) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

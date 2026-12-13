// Deterministic SAMPLE / DEMO dataset.
// This is synthetic data generated for demonstration purposes only.
// It is not real company data.

const REGIONS = ["North", "South", "East", "West"];
const SEGMENTS = ["Consumer", "Corporate", "Small Business"];

const CATALOG = {
  Electronics: [
    { product: "Wireless Headphones", basePrice: 129 },
    { product: "Smart Watch", basePrice: 249 },
    { product: "Laptop Stand", basePrice: 59 },
  ],
  Furniture: [
    { product: "Ergonomic Chair", basePrice: 329 },
    { product: "Standing Desk", basePrice: 549 },
    { product: "Bookshelf", basePrice: 189 },
  ],
  "Office Supplies": [
    { product: "Notebook Pack", basePrice: 24 },
    { product: "Desk Lamp", basePrice: 45 },
    { product: "Printer Paper Case", basePrice: 38 },
  ],
  Software: [
    { product: "Analytics License", basePrice: 899 },
    { product: "CRM Subscription", basePrice: 599 },
    { product: "Security Suite", basePrice: 399 },
  ],
};

// Small seeded PRNG so the sample data is identical on every run.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSampleSales() {
  const rand = mulberry32(20261213);
  const rows = [];
  let id = 1;

  // 12 months of sample orders: Jan 2025 - Dec 2025.
  for (let month = 0; month < 12; month++) {
    const seasonal = 1 + 0.35 * Math.sin((month / 12) * Math.PI * 2 - 0.6) + month * 0.03;
    const ordersThisMonth = Math.round(38 * seasonal);

    for (let i = 0; i < ordersThisMonth; i++) {
      const categories = Object.keys(CATALOG);
      const category = categories[Math.floor(rand() * categories.length)];
      const item = CATALOG[category][Math.floor(rand() * CATALOG[category].length)];
      const region = REGIONS[Math.floor(rand() * REGIONS.length)];
      const segment = SEGMENTS[Math.floor(rand() * SEGMENTS.length)];
      const day = 1 + Math.floor(rand() * 28);
      const units = 1 + Math.floor(rand() * (category === "Office Supplies" ? 20 : 6));
      const unitPrice = item.basePrice * (0.9 + rand() * 0.2);
      const revenue = Math.round(units * unitPrice * 100) / 100;
      const margin = 0.14 + rand() * 0.24;
      const profit = Math.round(revenue * margin * 100) / 100;

      rows.push({
        id: id++,
        order_date: `2025-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        region,
        category,
        product: item.product,
        customer_segment: segment,
        units,
        revenue,
        profit,
      });
    }
  }

  return rows.sort((a, b) => a.order_date.localeCompare(b.order_date));
}

export const sampleSales = generateSampleSales();
export const REGIONS_LIST = REGIONS;
export const CATEGORIES_LIST = Object.keys(CATALOG);

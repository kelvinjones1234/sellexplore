// One-off demo statistics for the "kelvins" store: 30 days of daily store
// metrics and per-product daily metrics. Requires the analytics migration to
// be applied and scripts/seed-kelvins-products.ts to have run first.
// Idempotent: uses upserts on the unique keys.
import { prisma } from "../src/lib/prisma.ts";

const SLUG = "kelvins";
const DAYS = 30;

const store = await prisma.store.findUnique({
  where: { slug: SLUG },
  select: { id: true, products: { select: { id: true, slug: true, price: true } } },
});
if (!store) throw new Error(`Store "${SLUG}" not found.`);
if (store.products.length === 0) {
  throw new Error("No products on this store. Run seed-kelvins-products.ts first.");
}

// Small deterministic PRNG so the numbers are stable between runs.
let seed = 42;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1));

const today = new Date();
const dayUtc = (offset: number) =>
  new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));

const sourceNames = ["direct", "instagram", "whatsapp", "google", "facebook"];
const deviceNames = ["MOBILE", "DESKTOP", "TABLET"];
const geoNames = ["Lagos", "Abuja", "Port Harcourt", "Uyo", "Ibadan"];

let storeDays = 0;
let productRows = 0;

for (let offset = DAYS - 1; offset >= 0; offset--) {
  const date = dayUtc(offset);
  // Weekend bump and a slow upward trend so the chart looks plausible.
  const weekend = [0, 6].includes(date.getUTCDay()) ? 1.25 : 1;
  const trend = 1 + (DAYS - offset) / DAYS * 0.6;
  const scale = weekend * trend;

  const sessions = Math.round(between(40, 70) * scale);
  const uniqueVisitors = Math.round(sessions * (0.7 + rand() * 0.15));
  const pageViews = Math.round(sessions * (2.2 + rand() * 1.2));
  const productViews = Math.round(pageViews * (0.45 + rand() * 0.15));
  const cartAdds = Math.round(productViews * (0.08 + rand() * 0.06));
  const whatsappClicks = Math.round(productViews * (0.04 + rand() * 0.04));
  const checkoutStarts = Math.round(cartAdds * (0.35 + rand() * 0.25));

  // Split the totals across sources, devices and geographies.
  const splitShares = (names: string[]) => {
    const raw = names.map(() => rand() + 0.1);
    const sum = raw.reduce((a, b) => a + b, 0);
    return Object.fromEntries(names.map((n, i) => [n, Math.round((raw[i] / sum) * sessions)]));
  };

  const dailyFields = {
    sessions,
    uniqueVisitors,
    pageViews,
    productViews,
    cartAdds,
    whatsappClicks,
    checkoutStarts,
    sourceBreakdown: splitShares(sourceNames),
    deviceBreakdown: splitShares(deviceNames),
    landingPages: { "/": between(10, 30), [`/${SLUG}/products`]: between(5, 20) },
    geoBreakdown: splitShares(geoNames),
  };

  await prisma.storeDailyMetric.upsert({
    where: { storeId_date: { storeId: store.id, date } },
    create: { storeId: store.id, date, ...dailyFields },
    update: dailyFields,
  });
  storeDays++;

  // Per-product numbers: the product views sum roughly to the store's productViews.
  const perProduct = store.products.map((p) => {
    const weight = 0.5 + rand();
    return { product: p, weight };
  });
  const weightSum = perProduct.reduce((a, b) => a + b.weight, 0);

  for (const { product, weight } of perProduct) {
    const share = weight / weightSum;
    const views = Math.round(productViews * share);
    const pCart = Math.round(cartAdds * share);
    const pWa = Math.round(whatsappClicks * share);
    const fields = { views, cartAdds: pCart, whatsappClicks: pWa };
    await prisma.storeProductDailyMetric.upsert({
      where: {
        storeId_productId_date: { storeId: store.id, productId: product.id, date },
      },
      create: { storeId: store.id, productId: product.id, date, ...fields },
      update: fields,
    });
    productRows++;
  }
}

console.log(
  `Seeded ${storeDays} store daily rows and ${productRows} product daily rows for "${SLUG}" (${DAYS} days).`,
);
await prisma.$disconnect();

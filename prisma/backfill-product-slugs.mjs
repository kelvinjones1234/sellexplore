// prisma/backfill-product-slugs.mjs
// One-off backfill for the `products.slug` column (added nullable, then made
// NOT NULL + unique). Generates a unique slug per product per store:
//   base slug = slugified product name (fallback "product")
//   on collision within the same store: append -2, -3, ...
// Run: node prisma/backfill-product-slugs.mjs
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const isLocalhost = (() => {
  try {
    const { hostname } = new URL(process.env.DATABASE_URL ?? "");
    return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(hostname);
  } catch {
    return false;
  }
})();

function resolveSslConfig() {
  if (isLocalhost) return undefined;
  const caCert = process.env.DATABASE_CA_CERT;
  if (caCert && caCert.trim().length > 0) {
    return {
      ca: caCert.replace(/\\n/g, "\n"),
      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
    };
  }
  if (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true") {
    return { rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
}

const ssl = resolveSslConfig();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ...(ssl ? { ssl } : {}),
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function slugify(value) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || "product"
  );
}

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, name: true, storeId: true },
    orderBy: [{ storeId: "asc" }, { createdAt: "asc" }],
  });

  const used = new Map(); // storeId -> Set<slug>
  let updated = 0;

  for (const p of products) {
    const base = slugify(p.name);
    const taken = used.get(p.storeId) ?? new Set();
    let candidate = base;
    let counter = 2;
    while (taken.has(candidate)) {
      candidate = `${base}-${counter}`;
      counter += 1;
    }
    taken.add(candidate);
    used.set(p.storeId, taken);

    await prisma.product.update({
      where: { id: p.id },
      data: { slug: candidate },
    });
    updated += 1;
  }

  console.log(`Backfilled ${updated} product slugs.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => pool.end());
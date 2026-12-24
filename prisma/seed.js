// Seed script: populates Explore banners (admin-curated) and official storefront templates.
//
// Run: node prisma/seed.js
// (Requires DATABASE_URL to be set, e.g. via .env / dotenv.)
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
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const banners = [
  {
    media_type: "image",
    file_url: "https://picsum.photos/seed/banner-fashion/1600/700",
    caption: "New Season Trends",
    subcaption:
      "Discover fresh styles from our top featured stores, curated by the Explore team.",
    link: "/explore",
    order: 1,
  },
  {
    media_type: "image",
    file_url: "https://picsum.photos/seed/banner-deals/1600/700",
    caption: "Featured Deals Of The Week",
    subcaption: "Hand-picked discounts on products from featured vendors.",
    link: "/explore",
    order: 2,
  },
  {
    media_type: "image",
    file_url: "https://picsum.photos/seed/banner-featured/1600/700",
    caption: "Meet Our Featured Stores",
    subcaption: "Explore unique brands carefully curated for you.",
    link: "/explore/stores",
    order: 3,
  },
];

async function main() {
  // 1. Explore banners (seed once when empty)
  const existing = await prisma.exploreBanner.count();
  if (existing > 0) {
    console.log(`ExploreBanner already has ${existing} row(s). Skipping banner seed.`);
  } else {
    for (const banner of banners) {
      await prisma.exploreBanner.create({
        data: banner,
      });
    }
    console.log(`Seeded ${banners.length} Explore banners.`);
  }

  // 2. Template Categories & Storefront Templates (idempotent upserts)
  const marketplaceCategory = await prisma.templateCategory.upsert({
    where: { slug: "marketplace" },
    update: {
      name: "Marketplace",
      description:
        "Versatile storefronts built for everyday online retail and multi-category catalogs.",
    },
    create: {
      name: "Marketplace",
      slug: "marketplace",
      description:
        "Versatile storefronts built for everyday online retail and multi-category catalogs.",
    },
  });

  const defaultTemplate = await prisma.template.upsert({
    where: { slug: "default-template" },
    update: {
      name: "Modern Marketplace",
      thumbnail: "/templates/default-template.png",
      isActive: true,
      isPro: false,
      isNew: true,
      categoryId: marketplaceCategory.id,
    },
    create: {
      name: "Modern Marketplace",
      slug: "default-template",
      thumbnail: "/templates/default-template.png",
      isActive: true,
      isPro: false,
      isNew: true,
      categoryId: marketplaceCategory.id,
    },
  });

  const minimalistCategory = await prisma.templateCategory.upsert({
    where: { slug: "minimalist" },
    update: {
      name: "Minimalist",
      description: "For simplicity and class",
    },
    create: {
      name: "Minimalist",
      slug: "minimalist",
      description: "For simplicity and class",
    },
  });

  const gentsTemplate = await prisma.template.upsert({
    where: { slug: "gents" },
    update: {
      name: "Gents",
      thumbnail: "/templates/gents.png",
      isActive: true,
      isPro: false,
      isNew: true,
      categoryId: minimalistCategory.id,
    },
    create: {
      name: "Gents",
      slug: "gents",
      thumbnail: "/templates/gents.png",
      isActive: true,
      isPro: false,
      isNew: true,
      categoryId: minimalistCategory.id,
    },
  });

  const msales1Template = await prisma.template.upsert({
    where: { slug: "msales1" },
    update: {
      name: "MSales1",
      thumbnail: "/templates/msales1.png",
      isActive: true,
      isPro: false,
      isNew: true,
      categoryId: minimalistCategory.id,
    },
    create: {
      name: "MSales1",
      slug: "msales1",
      thumbnail: "/templates/msales1.png",
      isActive: true,
      isPro: false,
      isNew: true,
      categoryId: minimalistCategory.id,
    },
  });

  console.log(
    `Upserted template category "${marketplaceCategory.slug}" (${marketplaceCategory.id}) and template "${defaultTemplate.slug}" (${defaultTemplate.id}).`,
  );
  console.log(
    `Upserted template category "${minimalistCategory.slug}" (${minimalistCategory.id}) and template "${gentsTemplate.slug}" (${gentsTemplate.id}).`,
  );
  console.log(
    `Upserted template "${msales1Template.slug}" (${msales1Template.id}) under "${minimalistCategory.slug}".`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

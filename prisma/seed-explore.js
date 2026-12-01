// Idempotent Explore data populator: ensures ExploreConfig, ExploreCategory,
// ExploreBanner, showcase Stores, and showcase Products with Images exist in PostgreSQL.
//
// Run: node prisma/seed-explore.js
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import crypto from "node:crypto";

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
      rejectUnauthorized:
        process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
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

const CATEGORIES = [
  {
    name: "Fashion & Apparel",
    slug: "fashion-apparel",
    description: "Clothing, footwear, and tailored accessories.",
    icon: "shopping-bag",
    imageUrl:
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&h=600&fit=crop&auto=format",
    sortOrder: 0,
  },
  {
    name: "Beauty & Personal Care",
    slug: "beauty-personal-care",
    description: "Skincare, botanical oils, cosmetics, and fragrances.",
    icon: "star",
    imageUrl:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&h=600&fit=crop&auto=format",
    sortOrder: 1,
  },
  {
    name: "Electronics & Gadgets",
    slug: "electronics-gadgets",
    description: "Audio gear, wearables, laptops, and everyday tech.",
    icon: "package",
    imageUrl:
      "https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=800&h=600&fit=crop&auto=format",
    sortOrder: 2,
  },
  {
    name: "Food & Groceries",
    slug: "food-groceries",
    description: "Small-batch pantry staples, coffee, and artisan snacks.",
    icon: "store",
    imageUrl:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&h=600&fit=crop&auto=format",
    sortOrder: 3,
  },
];

const SHOWCASE_STORES = [
  {
    ownerEmail: "eko-atelier@showcase.sellexplore.ng",
    ownerName: "Adaeze Okafor",
    store_name: "Eko Atelier",
    slug: "eko-atelier",
    location: "Lagos",
    nicheName: "Fashion & Apparel",
    categorySlug: "fashion-apparel",
    description:
      "Tailored outerwear, minimalist court sneakers, and leather carry goods crafted in Lagos.",
    logo: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop&auto=format",
    featuredOrder: 0,
    products: [
      {
        name: "Tailored Linen Blazer",
        slug: "tailored-linen-blazer",
        price: 42000,
        discountPrice: null,
        isFeatured: true,
        featuredOrder: 0,
        description:
          "Breathable unlined linen blazer cut for humid coastal weather.",
        imageUrl:
          "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Minimalist Court Sneakers",
        slug: "minimalist-court-sneakers",
        price: 58000,
        discountPrice: 46400,
        isFeatured: true,
        featuredOrder: 4,
        description: "Full-grain leather low-top sneakers with stitched cupsole.",
        imageUrl:
          "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Everyday Leather Tote",
        slug: "everyday-leather-tote",
        price: 36500,
        discountPrice: null,
        isFeatured: true,
        featuredOrder: 7,
        description: "Structured everyday leather tote with internal sleeve.",
        imageUrl:
          "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&h=800&fit=crop&auto=format",
      },
    ],
  },
  {
    ownerEmail: "lumina-skin@showcase.sellexplore.ng",
    ownerName: "Zainab Bello",
    store_name: "Lumina Skin",
    slug: "lumina-skin",
    location: "Lagos",
    nicheName: "Beauty & Personal Care",
    categorySlug: "beauty-personal-care",
    description:
      "Gentle botanical skincare formulated with cold-pressed West African oils.",
    logo: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=400&fit=crop&auto=format",
    featuredOrder: 1,
    products: [
      {
        name: "Botanical Glow Serum",
        slug: "botanical-glow-serum",
        price: 18500,
        discountPrice: 14500,
        isFeatured: true,
        featuredOrder: 1,
        description: "Vitamin-rich brightening serum with hibiscus extract.",
        imageUrl:
          "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Cold-Pressed Body Oil",
        slug: "cold-pressed-body-oil",
        price: 16000,
        discountPrice: null,
        isFeatured: true,
        featuredOrder: 6,
        description: "Fast-absorbing sweet almond and baobab body oil.",
        imageUrl:
          "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Calming Clay Cleanser",
        slug: "calming-clay-cleanser",
        price: 12500,
        discountPrice: 10500,
        isFeatured: false,
        featuredOrder: null,
        description: "Daily non-stripping cream cleanser for sensitive skin.",
        imageUrl:
          "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&h=800&fit=crop&auto=format",
      },
    ],
  },
  {
    ownerEmail: "pulse-gadgets@showcase.sellexplore.ng",
    ownerName: "Chidi Nwosu",
    store_name: "Pulse Gadgets",
    slug: "pulse-gadgets",
    location: "Abuja",
    nicheName: "Electronics & Gadgets",
    categorySlug: "electronics-gadgets",
    description:
      "Curated wireless audio, smart wearables, and desk accessories.",
    logo: "https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=400&h=400&fit=crop&auto=format",
    featuredOrder: 2,
    products: [
      {
        name: "Studio Wireless Audio",
        slug: "studio-wireless-audio",
        price: 95000,
        discountPrice: 76000,
        isFeatured: true,
        featuredOrder: 2,
        description: "Active noise-canceling over-ear headphones with 40h battery.",
        imageUrl:
          "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Series 4 Smart Watch",
        slug: "series-4-smart-watch",
        price: 68000,
        discountPrice: null,
        isFeatured: true,
        featuredOrder: 5,
        description: "AMOLED fitness tracker with sapphire glass and GPS.",
        imageUrl:
          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Tactile Wireless Keyboard",
        slug: "tactile-wireless-keyboard",
        price: 54000,
        discountPrice: 48500,
        isFeatured: false,
        featuredOrder: null,
        description: "Compact mechanical keyboard with multi-device Bluetooth.",
        imageUrl:
          "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&h=800&fit=crop&auto=format",
      },
    ],
  },
  {
    ownerEmail: "savanna-pantry@showcase.sellexplore.ng",
    ownerName: "Tunde Adeyemi",
    store_name: "Savanna Pantry",
    slug: "savanna-pantry",
    location: "Port Harcourt",
    nicheName: "Food & Groceries",
    categorySlug: "food-groceries",
    description:
      "Small-batch coffee roasts, raw blossom honey, and everyday pantry essentials.",
    logo: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&h=400&fit=crop&auto=format",
    featuredOrder: 3,
    products: [
      {
        name: "Single Origin Coffee",
        slug: "single-origin-coffee",
        price: 14000,
        discountPrice: 11900,
        isFeatured: true,
        featuredOrder: 3,
        description: "Medium-roast whole beans with dark cocoa and citrus notes.",
        imageUrl:
          "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Wildflower Raw Honey",
        slug: "wildflower-raw-honey",
        price: 9500,
        discountPrice: null,
        isFeatured: false,
        featuredOrder: null,
        description: "Unfiltered blossom honey harvested in Benue.",
        imageUrl:
          "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&h=800&fit=crop&auto=format",
      },
      {
        name: "Sourdough Pantry Loaf",
        slug: "sourdough-pantry-loaf",
        price: 6500,
        discountPrice: null,
        isFeatured: false,
        featuredOrder: null,
        description: "Slow-fermented country sourdough baked fresh daily.",
        imageUrl:
          "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&h=800&fit=crop&auto=format",
      },
    ],
  },
];

const SEEDED_BANNERS = [
  {
    id: "explore-banner-top-bar",
    media_type: "image",
    file_url:
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&h=500&fit=crop&auto=format",
    caption: "Verified Independent Nigerian Stores",
    subcaption: "Shop curated collections directly from independent brands nationwide.",
    ctaLabel: "Browse all stores",
    link: "/explore/stores",
    placement: "TOP_BAR",
    order: 0,
    is_active: true,
  },
  {
    id: "explore-banner-mid-spotlight",
    media_type: "image",
    file_url:
      "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?w=1600&h=640&fit=crop&auto=format",
    caption: "Weekend Curated Deals",
    subcaption: "Discover limited markdowns from verified SellExplore merchants.",
    ctaLabel: "Shop spotlight deals",
    link: "/explore#popular",
    placement: "MID_PAGE",
    order: 1,
    is_active: true,
  },
];

async function main() {
  const placeholderPassword = crypto
    .createHash("sha256")
    .update(`sellexplore-showcase-${Date.now()}-${Math.random()}`)
    .digest("hex");

  // 1. Default ExploreConfig singleton
  await prisma.exploreConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      editorialCategorySlug: "fashion-apparel",
      sectionOrder: [
        "hero",
        "top_banners",
        "featured_stores",
        "mid_banners",
        "editorial_department",
        "spotlight_products",
        "categories_grid",
        "seller_cta",
      ],
      sections: {
        hero: { enabled: true, heading: "sellexplore", limit: 5 },
        top_banners: { enabled: true, heading: "Announcements" },
        featured_stores: {
          enabled: true,
          heading: "Featured stores",
          limit: 8,
        },
        mid_banners: { enabled: true, heading: "Featured campaigns" },
        editorial_department: {
          enabled: true,
          heading: "Editorial spotlight",
          subtitle: "Independent Nigerian brands",
        },
        spotlight_products: {
          enabled: true,
          heading: "Popular right now",
          limit: 8,
        },
        categories_grid: { enabled: true, heading: "Explore by category" },
        seller_cta: {
          enabled: true,
          heading: "Bring your products to SellExplore",
        },
      },
    },
  });

  // 2. Niches & ExploreCategories
  const nicheByName = new Map();
  const categoryBySlug = new Map();

  for (const cat of CATEGORIES) {
    const niche = await prisma.niche.upsert({
      where: { name: cat.name },
      update: { description: cat.description },
      create: { name: cat.name, description: cat.description },
    });
    nicheByName.set(cat.name, niche);

    const exploreCat = await prisma.exploreCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        icon: cat.icon,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon: cat.icon,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    categoryBySlug.set(cat.slug, exploreCat);
  }

  // 3. Showcase Users, Stores, ProductCategories, Products, Images
  let productsSeeded = 0;
  for (const s of SHOWCASE_STORES) {
    const niche = nicheByName.get(s.nicheName);
    const exploreCat = categoryBySlug.get(s.categorySlug);

    const user = await prisma.user.upsert({
      where: { email: s.ownerEmail },
      update: { name: s.ownerName },
      create: {
        name: s.ownerName,
        email: s.ownerEmail,
        password: placeholderPassword,
        role: "SELLER",
      },
    });

    const store = await prisma.store.upsert({
      where: { slug: s.slug },
      update: {
        store_name: s.store_name,
        description: s.description,
        location: s.location,
        logo: s.logo,
        isFeatured: true,
        adminFeatured: true,
        featuredOrder: s.featuredOrder,
        isVerified: true,
        verifiedAt: new Date(),
        maintenanceMode: false,
        suspendedAt: null,
        nicheId: niche.id,
      },
      create: {
        store_name: s.store_name,
        slug: s.slug,
        description: s.description,
        location: s.location,
        logo: s.logo,
        isFeatured: true,
        adminFeatured: true,
        featuredOrder: s.featuredOrder,
        isVerified: true,
        verifiedAt: new Date(),
        maintenanceMode: false,
        ownerId: user.id,
        nicheId: niche.id,
      },
    });

    let productCat = await prisma.productCategory.findFirst({
      where: { storeId: store.id, slug: s.categorySlug },
    });
    if (!productCat) {
      productCat = await prisma.productCategory.create({
        data: {
          name: s.nicheName,
          slug: s.categorySlug,
          description: exploreCat.description,
          image: exploreCat.imageUrl,
          storeId: store.id,
        },
      });
    }

    for (const prod of s.products) {
      const savedProduct = await prisma.product.upsert({
        where: {
          storeId_slug: {
            storeId: store.id,
            slug: prod.slug,
          },
        },
        update: {
          name: prod.name,
          description: prod.description,
          price: prod.price,
          discountPrice: prod.discountPrice,
          availability: true,
          adminUnlistedAt: null,
          isFeatured: prod.isFeatured,
          adminFeatured: prod.isFeatured,
          featuredOrder: prod.featuredOrder,
          exploreCategoryId: exploreCat.id,
          categoryId: productCat.id,
        },
        create: {
          name: prod.name,
          slug: prod.slug,
          description: prod.description,
          price: prod.price,
          discountPrice: prod.discountPrice,
          quantity: 25,
          availability: true,
          isFeatured: prod.isFeatured,
          adminFeatured: prod.isFeatured,
          featuredOrder: prod.featuredOrder,
          exploreCategoryId: exploreCat.id,
          categoryId: productCat.id,
          storeId: store.id,
        },
      });

      const imgCount = await prisma.image.count({
        where: { productId: savedProduct.id },
      });
      if (imgCount === 0) {
        await prisma.image.create({
          data: {
            productId: savedProduct.id,
            url: prod.imageUrl,
            isThumbnail: true,
            order: 0,
          },
        });
      }
      productsSeeded += 1;
    }
  }

  // 4. ExploreBanners
  for (const banner of SEEDED_BANNERS) {
    await prisma.exploreBanner.upsert({
      where: { id: banner.id },
      update: {
        media_type: banner.media_type,
        file_url: banner.file_url,
        caption: banner.caption,
        subcaption: banner.subcaption,
        ctaLabel: banner.ctaLabel,
        link: banner.link,
        placement: banner.placement,
        order: banner.order,
        is_active: banner.is_active,
      },
      create: banner,
    });
  }

  console.log(
    JSON.stringify({
      ok: true,
      categoriesSeeded: CATEGORIES.length,
      storesSeeded: SHOWCASE_STORES.length,
      productsSeeded,
      bannersSeeded: SEEDED_BANNERS.length,
    }),
  );
}

main()
  .catch((error) => {
    console.error("[SEED_EXPLORE_ERROR]", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  AI_SEARCH_USER_AGENTS,
  canonicalUrl,
  DEFAULT_SITE_URL,
  INDEX_ROBOTS,
  LEGAL_NAME,
  NOINDEX_ROBOTS,
  productCanonicalUrl,
  resolveSiteUrl,
  SITE_NAME,
  SITE_URL,
  storeCanonicalUrl,
} from "@/src/lib/seo/config";
import {
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildStoreJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
} from "@/src/lib/seo/jsonld";
import {
  buildCoreSitemapEntries,
  computeRemainingSitemapBudget,
  computeSitemapChunkCount,
  enforceSitemapUrlCap,
  SITEMAP_MAX_URLS,
} from "@/src/lib/seo/sitemap";
import {
  buildPlatformLlmsTxt,
  buildStoreLlmsTxt,
  LLMS_STORE_MAX_PRODUCTS,
} from "@/src/lib/seo/llms";
import {
  buildFallbackOgImage,
  buildProductMetaDescription,
  buildProductMetaTitle,
  buildStoreMetaDescription,
  buildStoreMetaTitle,
  buildStoreRobots,
  extractStoreSocialUrls,
  ROOT_META_DESCRIPTION,
} from "@/src/lib/seo/metadata";
import robots from "@/src/app/robots";

describe("SEO config & canonical URL normalization", () => {
  it("resolves SITE_URL cleanly with default fallback and trailing-slash stripping", () => {
    assert.equal(resolveSiteUrl(undefined), DEFAULT_SITE_URL);
    assert.equal(resolveSiteUrl(""), DEFAULT_SITE_URL);
    assert.equal(resolveSiteUrl("https://Riff.Shop///"), "https://riff.shop");
    assert.equal(resolveSiteUrl("https://staging.riff.shop/"), "https://staging.riff.shop");
    assert.equal(SITE_NAME, "Riff");
    assert.equal(LEGAL_NAME, "Riff Commerce");
    assert.deepEqual(NOINDEX_ROBOTS, { index: false, follow: false });
    assert.deepEqual(INDEX_ROBOTS, { index: true, follow: true });
  });

  it("normalizes canonicalUrl: lowercase, no trailing slash except /, strips query params and hashes", () => {
    const base = "https://riff.shop";
    assert.equal(canonicalUrl("/", base), "https://riff.shop/");
    assert.equal(canonicalUrl("", base), "https://riff.shop/");
    assert.equal(canonicalUrl("/Explore/", base), "https://riff.shop/explore");
    assert.equal(
      canonicalUrl("/Explore/Fashion///", base),
      "https://riff.shop/explore/fashion",
    );
    assert.equal(
      canonicalUrl(
        "/Explore?q=shoes&utm_source=instagram&fbclid=abc123&sort=price_asc#top",
        base,
      ),
      "https://riff.shop/explore",
    );
    assert.equal(
      canonicalUrl(
        "https://Kicks.Riff.Shop/P/Air-Max-90/?utm_medium=cpc&ref=share#reviews",
        base,
      ),
      "https://kicks.riff.shop/p/air-max-90",
    );
    assert.equal(
      canonicalUrl("Pricing/?plan=pro", base),
      "https://riff.shop/pricing",
    );
  });

  it("builds normalized storefront and product canonical URLs", () => {
    assert.equal(
      storeCanonicalUrl("Kicks-Lagos", "https://riff.shop", null),
      "https://kicks-lagos.riff.shop/",
    );
    assert.equal(
      productCanonicalUrl("Kicks-Lagos", "Air-Max-90", "https://riff.shop", null),
      "https://kicks-lagos.riff.shop/p/air-max-90",
    );
  });
});

describe("JSON-LD builders & XSS-safe serialization", () => {
  it("escapes < as \\u003c to neutralize </script> injection while remaining valid JSON", () => {
    const payload = buildProductJsonLd({
      store: { slug: "kicks", name: 'Kicks </script><script>alert("xss")</script>' },
      product: {
        slug: "sneaker",
        name: "Air Sneaker </script><img src=x onerror=alert(1)>",
        description: "Test <!-- comment --> & <script>evil()</script>",
        price: 25000,
        availability: true,
        quantity: 4,
      },
    });

    const serialized = serializeJsonLd(payload);
    assert.equal(serialized.includes("</script>"), false);
    assert.equal(serialized.includes("<"), false);
    assert.equal(serialized.includes("\\u003c/script>"), true);

    const reparsed = JSON.parse(serialized) as Record<string, unknown>;
    assert.equal(reparsed["@type"], "Product");
    assert.equal(
      reparsed.name,
      "Air Sneaker </script><img src=x onerror=alert(1)>",
    );
  });

  it("builds valid Organization and WebSite JSON-LD with SearchAction", () => {
    const org = buildOrganizationJsonLd({
      url: "https://riff.shop/",
      sameAs: ["https://instagram.com/riffcommerce"],
      contactEmail: "hello@riff.shop",
    });

    assert.equal(org["@context"], "https://schema.org");
    assert.equal(org["@type"], "Organization");
    assert.equal(org.name, "Riff Commerce");
    assert.equal(org.url, "https://riff.shop/");
    assert.deepEqual(org.logo, {
      "@type": "ImageObject",
      url: "https://riff.shop/logo-schema.png",
      contentUrl: "https://riff.shop/logo-schema.png",
      width: 800,
      height: 800,
      caption: "Riff Commerce Logo",
    });
    assert.deepEqual(org.sameAs, ["https://instagram.com/riffcommerce"]);
    assert.equal(
      (org.contactPoint as Record<string, unknown>)["@type"],
      "ContactPoint",
    );
    assert.equal(
      (org.contactPoint as Record<string, unknown>).email,
      "hello@riff.shop",
    );

    const website = buildWebSiteJsonLd({ url: "https://riff.shop/" });
    assert.equal(website["@type"], "WebSite");
    assert.deepEqual(website.publisher, {
      "@type": "Organization",
      name: "Riff Commerce",
      url: "https://riff.shop/",
      logo: {
        "@type": "ImageObject",
        url: "https://riff.shop/logo-schema.png",
        contentUrl: "https://riff.shop/logo-schema.png",
        width: 800,
        height: 800,
        caption: "Riff Commerce Logo",
      },
    });
    const action = website.potentialAction as Record<string, unknown>;
    assert.equal(action["@type"], "SearchAction");
    assert.equal(
      (action.target as Record<string, unknown>).urlTemplate,
      "https://riff.shop/explore?q={search_term_string}",
    );
  });

  it("builds OnlineStore JSON-LD and keeps telephone fail-closed unless public", () => {
    const privatePhoneStore = buildStoreJsonLd({
      slug: "velvet-ng",
      name: "Velvet NG",
      url: "https://velvet-ng.riff.shop/",
      description: "Lagos womenswear atelier",
      logo: "https://cdn.riff.shop/velvet.png",
      telephone: "+2348012345678",
      location: "Lagos",
      address: "12 Admiralty Way, Lekki",
    });

    assert.equal(privatePhoneStore["@type"], "OnlineStore");
    assert.equal(privatePhoneStore.name, "Velvet NG");
    assert.equal(privatePhoneStore.url, "https://velvet-ng.riff.shop/");
    assert.equal("telephone" in privatePhoneStore, false);
    assert.deepEqual(privatePhoneStore.address, {
      "@type": "PostalAddress",
      streetAddress: "12 Admiralty Way, Lekki",
      addressLocality: "Lagos",
      addressCountry: "NG",
    });
    assert.equal(privatePhoneStore.areaServed, "Lagos");

    const publicPhoneStore = buildStoreJsonLd({
      slug: "velvet-ng",
      name: "Velvet NG",
      telephone: "+2348012345678",
      isTelephonePublic: true,
    });
    assert.equal(publicPhoneStore.telephone, "+2348012345678");
  });

  it("builds Product JSON-LD with NGN Offer, authoritative discount price, stock mapping, and seller", () => {
    const inStockProduct = buildProductJsonLd({
      store: { slug: "kicks", name: "Kicks Lagos" },
      product: {
        slug: "runner-pro",
        name: "Runner Pro",
        description: "Breathable everyday sneaker.",
        price: 45000,
        discountPrice: 38500,
        availability: true,
        quantity: 12,
        images: ["https://cdn.riff.shop/runner.jpg"],
        categoryName: "Footwear",
        url: "https://kicks.riff.shop/p/runner-pro",
      },
    });

    assert.equal(inStockProduct["@context"], "https://schema.org");
    assert.equal(inStockProduct["@type"], "Product");
    assert.equal(inStockProduct.name, "Runner Pro");
    assert.equal("aggregateRating" in inStockProduct, false);
    assert.equal("review" in inStockProduct, false);

    const offer = inStockProduct.offers as Record<string, unknown>;
    assert.equal(offer["@type"], "Offer");
    assert.equal(offer.priceCurrency, "NGN");
    assert.equal(offer.price, "38500.00");
    assert.equal(offer.availability, "https://schema.org/InStock");
    assert.equal(offer.url, "https://kicks.riff.shop/p/runner-pro");
    assert.deepEqual(offer.seller, {
      "@type": "Organization",
      name: "Kicks Lagos",
    });

    const outOfStockProduct = buildProductJsonLd({
      store: { slug: "kicks", name: "Kicks Lagos" },
      product: {
        slug: "sold-out-cap",
        name: "Sold Out Cap",
        price: 12000,
        availability: true,
        quantity: 0,
      },
    });
    const oosOffer = outOfStockProduct.offers as Record<string, unknown>;
    assert.equal(oosOffer.availability, "https://schema.org/OutOfStock");
    assert.equal(oosOffer.price, "12000.00");
  });

  it("emits ProductGroup with hasVariant when product variants exist", () => {
    const group = buildProductJsonLd({
      store: { slug: "kicks", name: "Kicks Lagos" },
      product: {
        id: "prod_123",
        slug: "linen-shirt",
        name: "Linen Shirt",
        price: 18000,
        availability: true,
        quantity: 5,
        url: "https://kicks.riff.shop/p/linen-shirt",
      },
      variants: [
        { name: "Medium", price: 18000, quantity: 3 },
        { name: "XL", price: 20500, quantity: 0 },
      ],
    });

    assert.equal(group["@type"], "ProductGroup");
    assert.equal(group.productGroupID, "prod_123");
    const variants = group.hasVariant as Record<string, unknown>[];
    assert.equal(variants.length, 2);
    assert.equal(variants[0].name, "Linen Shirt - Medium");
    assert.equal(
      (variants[0].offers as Record<string, unknown>).price,
      "18000.00",
    );
    assert.equal(
      (variants[0].offers as Record<string, unknown>).availability,
      "https://schema.org/InStock",
    );
    assert.equal(variants[1].name, "Linen Shirt - XL");
    assert.equal(
      (variants[1].offers as Record<string, unknown>).price,
      "20500.00",
    );
    assert.equal(
      (variants[1].offers as Record<string, unknown>).availability,
      "https://schema.org/OutOfStock",
    );
  });

  it("builds valid BreadcrumbList JSON-LD for Home -> Explore -> Store -> Product", () => {
    const crumbs = buildBreadcrumbJsonLd([
      { name: "Home", url: "https://riff.shop/" },
      { name: "Explore", url: "https://riff.shop/Explore/" },
      { name: "Kicks Lagos", url: "https://kicks.riff.shop/" },
      { name: "Runner Pro", url: "https://kicks.riff.shop/p/Runner-Pro/?utm_source=ig" },
    ]);

    assert.equal(crumbs["@context"], "https://schema.org");
    assert.equal(crumbs["@type"], "BreadcrumbList");
    const list = crumbs.itemListElement as Record<string, unknown>[];
    assert.equal(list.length, 4);
    assert.deepEqual(list[0], {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: "https://riff.shop/",
    });
    assert.deepEqual(list[1], {
      "@type": "ListItem",
      position: 2,
      name: "Explore",
      item: "https://riff.shop/explore",
    });
    assert.deepEqual(list[3], {
      "@type": "ListItem",
      position: 4,
      name: "Runner Pro",
      item: "https://kicks.riff.shop/p/runner-pro",
    });
  });
});

describe("robots() crawl rules & AI search bot access", () => {
  it("disallows /dashboard/, /clone/, and private routes while allowing / and AI search bots", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

    assert.equal(config.sitemap, `${SITE_URL}/sitemap.xml`);
    assert.equal(config.host, SITE_URL);

    const wildcardRule = rules.find((rule) => rule.userAgent === "*");
    assert.ok(wildcardRule, "Expected wildcard (*) robots rule");
    assert.equal(wildcardRule.allow, "/");

    const disallowed = Array.isArray(wildcardRule.disallow)
      ? wildcardRule.disallow
      : wildcardRule.disallow
        ? [wildcardRule.disallow]
        : [];

    for (const requiredPath of [
      "/api/",
      "/admin/",
      "/dashboard/",
      "/auth/",
      "/login",
      "/register",
      "/checkout/",
      "/orders/",
      "/clone/",
      "/supply/",
    ]) {
      assert.equal(
        disallowed.includes(requiredPath),
        true,
        `Expected ${requiredPath} to be disallowed`,
      );
    }

    for (const bot of AI_SEARCH_USER_AGENTS) {
      const botRule = rules.find((rule) => rule.userAgent === bot);
      assert.ok(botRule, `Expected explicit robots rule for ${bot}`);
      assert.equal(botRule.allow, "/");
      const botDisallowed = Array.isArray(botRule.disallow)
        ? botRule.disallow
        : botRule.disallow
          ? [botRule.disallow]
          : [];
      assert.equal(botDisallowed.includes("/dashboard/"), true);
      assert.equal(botDisallowed.includes("/clone/"), true);
    }
  });
});

describe("Sitemap helpers & llms.txt formatters", () => {
  it("enforces Google's 50,000-URL sitemap cap and includes core platform routes", () => {
    const core = buildCoreSitemapEntries("https://riff.shop");
    assert.deepEqual(
      core.map((entry) => entry.url),
      [
        "https://riff.shop/",
        "https://riff.shop/explore",
        "https://riff.shop/pricing",
        "https://riff.shop/about",
        "https://riff.shop/terms",
        "https://riff.shop/privacy",
      ],
    );

    assert.equal(SITEMAP_MAX_URLS, 50_000);
    assert.equal(enforceSitemapUrlCap(new Array(60_000).fill(1)).length, 50_000);
    assert.equal(computeRemainingSitemapBudget(core.length, 50_000), 49_994);
    assert.equal(computeSitemapChunkCount(120_000, 50_000), 3);
  });

  it("formats platform and store llms.txt markdown cleanly with 50-product cap", () => {
    const platformMd = buildPlatformLlmsTxt({
      baseUrl: "https://riff.shop",
      categories: [
        { name: "Fashion", slug: "fashion", productCount: 42 },
      ],
      stores: [
        {
          slug: "kicks-lagos",
          name: "Kicks Lagos",
          location: "Lagos",
          nicheName: "Footwear",
          productCount: 18,
        },
      ],
    });

    assert.equal(platformMd.includes("# Riff Commerce"), true);
    assert.equal(platformMd.includes("## Brand & Media Assets"), true);
    assert.equal(platformMd.includes("https://riff.shop/logo-orange.svg"), true);
    assert.equal(platformMd.includes("https://riff.shop/logo-white.svg"), true);
    assert.equal(platformMd.includes("https://riff.shop/logo-orange.png"), true);
    assert.equal(platformMd.includes("https://riff.shop/logo-white.png"), true);
    assert.equal(platformMd.includes("https://riff.shop/logo-schema.png"), true);
    assert.equal(platformMd.includes("https://riff.shop/icon-512.png"), true);
    assert.equal(platformMd.includes("https://riff.shop/opengraph-image"), true);
    assert.equal(platformMd.includes("https://riff.shop/explore"), true);
    assert.equal(platformMd.includes("https://riff.shop/pricing"), true);
    assert.equal(platformMd.includes("18 products"), true);

    const manyProducts = Array.from({ length: 65 }, (_, i) => ({
      slug: `item-${i + 1}`,
      name: `Item ${i + 1}`,
      price: 10000 + i * 500,
      discountPrice: i === 0 ? 8500 : null,
      categoryName: "Footwear",
      quantity: 5,
    }));

    const storeMd = buildStoreLlmsTxt({
      baseUrl: "https://riff.shop",
      store: {
        slug: "kicks-lagos",
        name: "Kicks Lagos",
        bio: "Curated footwear in Lagos",
        location: "Lagos, Nigeria",
      },
      checkoutMethods: ["Online Checkout (Paystack)", "WhatsApp Direct Ordering"],
      products: manyProducts,
    });

    assert.equal(storeMd.includes("# Kicks Lagos"), true);
    assert.equal(storeMd.includes(`## In-Stock Catalog (${LLMS_STORE_MAX_PRODUCTS})`), true);
    assert.equal(storeMd.includes("NGN 8,500"), true);
    assert.equal(storeMd.includes("Item 50"), true);
    assert.equal(storeMd.includes("Item 51"), false);
  });
});

describe("Phase 2 metadata builders & robots guards", () => {
  it("keeps ROOT_META_DESCRIPTION within 140-160 characters", () => {
    assert.ok(
      ROOT_META_DESCRIPTION.length >= 140 &&
        ROOT_META_DESCRIPTION.length <= 160,
      `Expected 140-160 chars, got ${ROOT_META_DESCRIPTION.length}`,
    );
  });

  it("formats store titles, 140-160 char descriptions, and zero-product/inactive robots guards", () => {
    assert.equal(
      buildStoreMetaTitle("Kicks Lagos"),
      "Kicks Lagos — Shop Online | Riff",
    );

    const populatedDesc = buildStoreMetaDescription({
      name: "Kicks Lagos",
      description: "Curated footwear in Lekki, Lagos.",
      location: "Lagos",
    });
    assert.ok(
      populatedDesc.length >= 140 && populatedDesc.length <= 160,
      `Expected 140-160 chars for populated store bio, got ${populatedDesc.length}: ${populatedDesc}`,
    );

    const emptyDesc = buildStoreMetaDescription({
      name: "Velvet Atelier",
      location: "Abuja",
    });
    assert.ok(
      emptyDesc.length >= 140 && emptyDesc.length <= 160,
      `Expected 140-160 chars for empty store bio, got ${emptyDesc.length}: ${emptyDesc}`,
    );

    assert.deepEqual(
      buildStoreRobots({ publishedProductCount: 0 }),
      { index: false, follow: true },
    );
    assert.deepEqual(
      buildStoreRobots({ publishedProductCount: 5, maintenanceMode: true }),
      { index: false, follow: true },
    );
    assert.deepEqual(
      buildStoreRobots({
        publishedProductCount: 5,
        suspendedAt: "2026-01-01T00:00:00Z",
      }),
      { index: false, follow: true },
    );
    assert.deepEqual(
      buildStoreRobots({ publishedProductCount: 5, isDraftPreview: true }),
      { index: false, follow: false },
    );
    assert.deepEqual(
      buildStoreRobots({ publishedProductCount: 5 }),
      { index: true, follow: true },
    );
  });

  it("differentiates cloned products with price + store title, strips HTML, and uses 1200x630 fallback OG", () => {
    assert.equal(
      buildProductMetaTitle({
        productName: "Air Runner Sneaker",
        price: 45000,
        discountPrice: 38500,
        storeName: "Kicks Lagos",
      }),
      "Air Runner Sneaker — ₦38,500 | Kicks Lagos",
    );
    assert.equal(
      buildProductMetaTitle({
        productName: "Air Runner Sneaker",
        price: 45000,
        discountPrice: null,
        storeName: "Abuja Drip",
      }),
      "Air Runner Sneaker — ₦45,000 | Abuja Drip",
    );

    const cleanProductDesc = buildProductMetaDescription({
      name: "Air Runner Sneaker",
      description: "<p>Breathable <strong>mesh</strong> upper for daily wear.</p>",
      price: 45000,
      discountPrice: 38500,
      storeName: "Kicks Lagos",
      categoryName: "Footwear",
      location: "Lagos",
    });
    assert.equal(cleanProductDesc.includes("<p>"), false);
    assert.equal(cleanProductDesc.includes("<strong>"), false);
    assert.ok(
      cleanProductDesc.length >= 140 && cleanProductDesc.length <= 160,
      `Expected 140-160 chars for product desc, got ${cleanProductDesc.length}: ${cleanProductDesc}`,
    );

    const fallbackOg = buildFallbackOgImage("Kicks Lagos", "https://riff.shop");
    assert.deepEqual(fallbackOg, {
      url: "https://riff.shop/opengraph-image",
      width: 1200,
      height: 630,
      alt: "Kicks Lagos",
    });

    assert.deepEqual(
      extractStoreSocialUrls({
        instagram: "https://instagram.com/kickslagos",
        whatsapp: "+2348012345678",
        tiktok: "https://tiktok.com/@kickslagos",
        duplicate: "https://instagram.com/kickslagos",
        invalid: "javascript:alert(1)",
      }),
      [
        "https://instagram.com/kickslagos",
        "https://tiktok.com/@kickslagos",
      ],
    );
  });
});

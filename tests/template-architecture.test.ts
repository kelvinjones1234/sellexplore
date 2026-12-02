import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_TEMPLATE_ID,
  buildGoogleFontsHref,
  deriveGoogleFontsFromBrand,
  getAllTemplateManifests,
  getTemplateManifest,
  isCanvasBundleRegistered,
  isOS2BundleRegistered,
  isRegisteredTemplate,
  isStorefrontBundleRegistered,
} from "@/src/templates/registry";
import { isOS2Manifest, type StandardPageKey } from "@/src/templates/template.types";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import {
  adaptLegacyV1FooterGroupToOS2,
  adaptLegacyV1PageToOS2,
} from "@/src/lib/os2-legacy-adapter";
import { hasActiveProTemplatePlan } from "@/src/lib/template-access";
import {
  buildDefaultSectionInstance,
  isSectionAllowedInTarget,
} from "@/src/templates/os2.types";
import {
  validateOS2PageTemplate,
  validateOS2SectionGroup,
  validateOS2SettingsData,
} from "@/src/lib/validate-payload";
import {
  catalogProductToDetailProduct,
  resolveCategoryById,
  resolveCollectionSource,
  resolveDynamicString,
  resolveProductById,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";

describe("Code-driven template registry & manifests", () => {
  it("registers default-template and atelier-dawn on unified OS 2.0 loaders without legacy split dependencies", () => {
    assert.equal(isRegisteredTemplate(DEFAULT_TEMPLATE_ID), true);
    assert.equal(isRegisteredTemplate("atelier-dawn"), true);
    assert.equal(isRegisteredTemplate("nonexistent-theme"), false);

    assert.equal(isOS2BundleRegistered(DEFAULT_TEMPLATE_ID), true);
    assert.equal(isStorefrontBundleRegistered(DEFAULT_TEMPLATE_ID), false);
    assert.equal(isCanvasBundleRegistered(DEFAULT_TEMPLATE_ID), false);

    assert.equal(isOS2BundleRegistered("atelier-dawn"), true);
    assert.equal(isStorefrontBundleRegistered("atelier-dawn"), false);
    assert.equal(isCanvasBundleRegistered("atelier-dawn"), false);

    const manifests = getAllTemplateManifests();
    assert.ok(manifests.length >= 2);

    const defaultTpl = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const atelier = getTemplateManifest("atelier-dawn");
    assert.equal(isOS2Manifest(defaultTpl), true);
    assert.equal(isOS2Manifest(atelier), true);
  });

  it("derives Google Fonts from carried-over brand fonts", () => {
    const merged = deriveGoogleFontsFromBrand(
      {
        headingFont: "'Playfair Display', serif",
        bodyFont: "'DM Sans', Inter, sans-serif",
      },
      ["Inter:wght@400;500;600"],
    );
    assert.ok(merged.some((f) => f.includes("Playfair+Display")));
    assert.ok(merged.some((f) => f.includes("DM+Sans")));
    const href = buildGoogleFontsHref(merged);
    assert.ok(href && href.startsWith("https://fonts.googleapis.com/css2?"));
  });
});

describe("Brand identity carry-over on template switch", () => {
  it("preserves brand colors, fonts, radius, and authored content while resetting spatial layout", () => {
    const target = getTemplateManifest("atelier-dawn");
    const { portedLayout, portedBrand } = portLayoutToTargetTheme({
      currentLayout: {
        content: { "hero-1-title": "Custom Headline" },
        positions: { "hero-1-title": { x: 120, y: 80 } },
        sizes: { "hero-1-title": { width: 320, height: 60 } },
        elementBounds: { "hero-1-title": { x: 10, y: 10, width: 200, height: 40 } },
        pageSections: { home: ["legacy-only"] },
      },
      currentBrand: {
        primaryColor: "#1D4ED8",
        secondaryColor: "#64748B",
        backgroundColor: "#F8FAFC",
        textColor: "#0F172A",
        headingFont: "'Playfair Display', serif",
        bodyFont: "'DM Sans', sans-serif",
        borderRadius: "pill",
        navbarHeight: "72px",
      },
      targetTemplate: target,
    });

    assert.equal(portedBrand.primaryColor, "#1D4ED8");
    assert.equal(portedBrand.secondaryColor, "#64748B");
    assert.equal(portedBrand.backgroundColor, "#F8FAFC");
    assert.equal(portedBrand.textColor, "#0F172A");
    assert.equal(portedBrand.headingFont, "'Playfair Display', serif");
    assert.equal(portedBrand.bodyFont, "'DM Sans', sans-serif");
    assert.equal(portedBrand.borderRadius, "pill");
    assert.equal(portedBrand.navbarHeight, "72px");

    assert.deepEqual(portedLayout.content, { "hero-1-title": "Custom Headline" });
    assert.deepEqual(portedLayout.positions, {});
    assert.deepEqual(portedLayout.sizes, {});
    assert.deepEqual(portedLayout.elementBounds, {});
    assert.deepEqual(portedLayout.pageSections, target.defaultSections);
  });
});

describe("Strict Pro plan gating", () => {
  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const soonDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  it("blocks FREE, expired, canceled, and past-due stores", () => {
    assert.equal(
      hasActiveProTemplatePlan({ plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null }),
      false,
    );
    assert.equal(
      hasActiveProTemplatePlan({ plan: "PRO", planStatus: "ACTIVE", planExpiresAt: pastDate }),
      false,
    );
    assert.equal(
      hasActiveProTemplatePlan({ plan: "GROW", planStatus: "CANCELED", planExpiresAt: futureDate }),
      false,
    );
    assert.equal(
      hasActiveProTemplatePlan({ plan: "PRO", planStatus: "PAST_DUE", planExpiresAt: futureDate }),
      false,
    );
  });

  it("allows active, expiring-soon, and manual-override GROW/PRO stores", () => {
    assert.equal(
      hasActiveProTemplatePlan({ plan: "GROW", planStatus: "ACTIVE", planExpiresAt: futureDate }),
      true,
    );
    assert.equal(
      hasActiveProTemplatePlan({ plan: "PRO", planStatus: "ACTIVE", planExpiresAt: futureDate }),
      true,
    );
    assert.equal(
      hasActiveProTemplatePlan({ plan: "GROW", planStatus: "ACTIVE", planExpiresAt: soonDate }),
      true,
    );
    assert.equal(
      hasActiveProTemplatePlan({ plan: "PRO", planStatus: "MANUAL_OVERRIDE", planExpiresAt: null }),
      true,
    );
  });
});

describe("OS 2.0 schema validation & dynamic sources", () => {
  it("validates page templates, section groups, and theme settings for both default-template and atelier-dawn", () => {
    const standardKeys: StandardPageKey[] = [
      "home",
      "about",
      "categories-index",
      "category-detail",
      "product-detail",
    ];

    for (const slug of [DEFAULT_TEMPLATE_ID, "atelier-dawn"]) {
      const manifest = getTemplateManifest(slug);
      assert.ok(isOS2Manifest(manifest), `${slug} should be an OS 2.0 manifest`);

      const defaultHero = buildDefaultSectionInstance(manifest.os2Sections["hero-banner"]);
      assert.equal(defaultHero.type, "hero-banner");
      assert.ok(Array.isArray(defaultHero.blockOrder) && defaultHero.blockOrder.length > 0);

      const pageValidation = validateOS2PageTemplate(
        {
          sections: {
            "hero-1": defaultHero,
            "evil-unknown": { type: "script-injector", settings: {} },
          },
          order: ["hero-1", "evil-unknown"],
        },
        manifest,
      );
      assert.equal(pageValidation.ok, true);
      assert.deepEqual(pageValidation.value?.order, ["hero-1"]);

      const headerValidation = validateOS2SectionGroup(
        {
          sections: {
            "hdr-1": buildDefaultSectionInstance(manifest.os2Sections["header-navbar"]),
            "hero-disallowed": defaultHero,
          },
          order: ["hdr-1", "hero-disallowed"],
        },
        manifest,
        "header",
      );
      assert.equal(headerValidation.ok, true);
      assert.deepEqual(headerValidation.value?.order, ["hdr-1"]);

      const settingsValidation = validateOS2SettingsData(
        {
          primaryColor: "#BC5633",
          borderRadius: "pill",
          unknownInjectionKey: "drop",
        },
        manifest,
      );
      assert.equal(settingsValidation.ok, true);
      assert.equal(settingsValidation.value?.primaryColor, "#BC5633");
      assert.equal("unknownInjectionKey" in (settingsValidation.value ?? {}), false);

      assert.equal(
        isSectionAllowedInTarget(
          manifest.os2Sections["main-product"],
          { scope: "page", pageKey: "home" },
          [],
          {},
        ),
        false,
      );
      assert.equal(
        isSectionAllowedInTarget(
          manifest.os2Sections["hero-banner"],
          { scope: "page", pageKey: "home" },
          [],
          {},
        ),
        true,
      );

      for (const pageKey of standardKeys) {
        const checked = validateOS2PageTemplate(
          manifest.defaultPageTemplates[pageKey],
          manifest,
        );
        assert.equal(checked.ok, true, `${slug} failed validation on ${pageKey}`);
        assert.ok((checked.value?.order.length ?? 0) > 0);
      }

      const customChecked = validateOS2PageTemplate(
        manifest.defaultCustomPageTemplate,
        manifest,
      );
      assert.equal(customChecked.ok, true);
      assert.ok((customChecked.value?.order.length ?? 0) > 0);

      const headerGroupChecked = validateOS2SectionGroup(
        manifest.defaultHeaderGroup,
        manifest,
        "header",
      );
      assert.equal(headerGroupChecked.ok, true);
      assert.ok((headerGroupChecked.value?.order.length ?? 0) > 0);

      const footerGroupChecked = validateOS2SectionGroup(
        manifest.defaultFooterGroup,
        manifest,
        "footer",
      );
      assert.equal(footerGroupChecked.ok, true);
      assert.ok((footerGroupChecked.value?.order.length ?? 0) > 0);
    }
  });

  it("losslessly adapts legacy Classic v1 page & footer payloads onto Modern Marketplace OS 2.0 schemas", () => {
    const manifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.ok(isOS2Manifest(manifest));

    const legacyHome = {
      content: {
        "hero-1-headline": "Artisan Home Goods",
        "hero-1-subheading": "Crafted in Lagos.",
        "hero-1-button-1": "Explore Now",
        "footer-1-desc": "Lagos flagship retail studio.",
      },
      buttonLinks: {
        "hero-1-button-1": "/categories/home",
      },
      sectionProps: {
        "hero-1": {
          backgroundImage: "https://example.com/hero.jpg",
          position: "center",
          overlayStyle: "classic-noir",
          overlayOpacity: 40,
        },
        "categories-1": { hidden: true },
        "featured-1": { columns: 3, showHotDeals: false },
        "footer-1": { showContact: false, showSocials: true, copyrightText: "Studio Rights." },
      },
      pageSections: {
        home: ["hero-1", "categories-1", "featured-1", "items-group"],
      },
    };

    const adaptedHome = adaptLegacyV1PageToOS2(legacyHome, "home", manifest);
    const homeCheck = validateOS2PageTemplate(adaptedHome, manifest);
    assert.equal(homeCheck.ok, true);
    assert.equal(adaptedHome.sections["hero-1"].settings.backgroundImage, "https://example.com/hero.jpg");
    assert.equal(adaptedHome.sections["hero-1"].settings.alignment, "center");
    assert.equal(adaptedHome.sections["hero-1"].settings.overlayStyle, "dark-vignette");
    assert.equal(adaptedHome.sections["hero-1"].blocks?.headline.settings.text, "Artisan Home Goods");
    assert.equal(adaptedHome.sections["hero-1"].blocks?.cta1.settings.label, "Explore Now");
    assert.equal(adaptedHome.sections["hero-1"].blocks?.cta1.settings.href, "/categories/home");
    assert.equal(adaptedHome.sections["categories-1"].disabled, true);
    assert.equal(adaptedHome.sections["featured-1"].settings.columns, 3);
    assert.equal(adaptedHome.sections["hot-deals-1"].disabled, true);
    assert.deepEqual(adaptedHome.order, [
      "hero-1",
      "categories-1",
      "recent-1",
      "featured-1",
      "hot-deals-1",
      "bento-1",
    ]);

    const adaptedFooter = adaptLegacyV1FooterGroupToOS2(null, legacyHome, manifest);
    const footerCheck = validateOS2SectionGroup(adaptedFooter, manifest, "footer");
    assert.equal(footerCheck.ok, true);
    assert.equal(adaptedFooter.sections["ftr-main"].settings.description, "Lagos flagship retail studio.");
    assert.equal(adaptedFooter.sections["ftr-main"].settings.showContact, false);
    assert.equal(adaptedFooter.sections["ftr-main"].settings.copyrightText, "Studio Rights.");

    const adaptedAbout = adaptLegacyV1PageToOS2(
      {
        content: { "about-1-title": "Our Heritage" },
        sectionProps: { "about-gallery": { columns: 4 } },
      },
      "about",
      manifest,
    );
    const aboutCheck = validateOS2PageTemplate(adaptedAbout, manifest);
    assert.equal(aboutCheck.ok, true);
    assert.equal(adaptedAbout.sections["about-main"].settings.title, "Our Heritage");
    assert.equal(adaptedAbout.sections["about-main"].settings.galleryColumns, 4);

    // Already-valid OS 2.0 containers pass through unchanged
    const passthrough = adaptLegacyV1PageToOS2(manifest.defaultPageTemplates.home, "home", manifest);
    assert.deepEqual(passthrough, manifest.defaultPageTemplates.home);
  });

  it("resolves live catalog sources, preview fallbacks, detail conversions, and dynamic string tokens safely", () => {
    const sampleCatalog: StoreCatalogData = {
      success: true,
      storeId: "store-1",
      storeName: "Loom House",
      products: [
        {
          id: "p1",
          slug: "woven-tote",
          name: "Woven Tote",
          description: "Hand-loomed cotton carryall",
          price: "25000",
          discountPrice: "21500",
          quantity: 8,
          availability: true,
          featured: true,
          hotDeal: true,
          recent: false,
          categoryId: "cat-1",
          categoryName: "Bags",
          image: "https://example.com/tote.jpg",
          optionCount: 0,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
        {
          id: "p2",
          slug: "linen-scarf",
          name: "Linen Scarf",
          description: "Lightweight dyed scarf",
          price: "14000",
          discountPrice: null,
          quantity: 5,
          availability: true,
          featured: false,
          hotDeal: false,
          recent: true,
          categoryId: "cat-2",
          categoryName: "Accessories",
          image: "https://example.com/scarf.jpg",
          optionCount: 0,
          createdAt: "2026-12-02T00:00:00.000Z",
        },
      ],
      categories: [
        {
          id: "cat-1",
          name: "Bags",
          slug: "bags",
          image: null,
          productCount: 1,
        },
        {
          id: "cat-2",
          name: "Accessories",
          slug: "accessories",
          image: null,
          productCount: 1,
        },
      ],
      featuredProducts: [],
      hotDeals: [],
      recentProducts: [],
      counts: { products: 2, categories: 2, featured: 1, hotDeals: 1, recent: 1 },
    };

    assert.equal(resolveCollectionSource("all", sampleCatalog).length, 2);
    assert.equal(
      resolveCollectionSource("all", sampleCatalog, { limit: 1 }).length,
      1,
    );
    assert.deepEqual(
      resolveCollectionSource("featured", sampleCatalog).map((p) => p.id),
      ["p1"],
    );
    assert.deepEqual(
      resolveCollectionSource("hot-deals", sampleCatalog).map((p) => p.id),
      ["p1"],
    );
    assert.deepEqual(
      resolveCollectionSource("recent", sampleCatalog).map((p) => p.id),
      ["p2"],
    );

    const resolved = resolveCollectionSource("category:cat-1", sampleCatalog);
    assert.equal(resolved.length, 1);
    assert.equal(resolved[0].price, 25000);
    assert.equal(resolved[0].discount_price, 21500);

    assert.equal(
      resolveCollectionSource("all", null, { usePreviewFallback: false }).length,
      0,
    );
    assert.ok(
      resolveCollectionSource("all", null, { usePreviewFallback: true }).length >
        0,
    );
    assert.equal(resolveStoreCategories(sampleCatalog).length, 2);
    assert.ok(resolveStoreCategories(null, true).length > 0);
    assert.equal(resolveCategoryById("cat-2", sampleCatalog)?.name, "Accessories");
    assert.equal(resolveProductById("p2", sampleCatalog)?.slug, "linen-scarf");

    const detail = catalogProductToDetailProduct(sampleCatalog.products[0]);
    assert.equal(detail.price, 25000);
    assert.equal(detail.discount_price, 21500);
    assert.deepEqual(detail.category, { name: "Bags" });
    assert.equal(detail.images[0].image, "https://example.com/tote.jpg");

    const rendered = resolveDynamicString(
      "Welcome to {{ store.name }} — {{ product.name }} ({{ unknown.token }})",
      { storeName: "Loom House", product: detail },
    );
    assert.equal(rendered, "Welcome to Loom House — Woven Tote ({{ unknown.token }})");
  });
});

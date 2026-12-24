import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_TEMPLATE_ID,
  buildGoogleFontsHref,
  buildStorefrontThemeTokens,
  collectOS2GoogleFonts,
  deriveGoogleFontsFromBrand,
  getAllTemplateManifests,
  getTemplateManifest,
  isOS2BundleRegistered,
  isRegisteredTemplate,
} from "@/src/templates/registry";
import { isOS2Manifest, type StandardPageKey } from "@/src/templates/template.types";
import {
  cloneOS2SectionWithNewId,
  getOS2SectionDynamicSchema,
  packFlatSlicesIntoOS2Containers,
  projectOS2PageIntoFlatSlices,
} from "@/src/builder/os2/os2-store-bridge";
import { hasActiveProTemplatePlan } from "@/src/lib/template-access";
import {
  buildDefaultSectionInstance,
  isSectionAllowedInTarget,
} from "@/src/templates/os2.types";
import {
  buildFactoryOS2PageTemplate,
  buildFactoryOS2ThemeDefaults,
  DEFAULT_THEME_NAVIGATION,
  isValidOS2Container,
  resolveOS2PageTemplate,
  resolveOS2SectionGroup,
  STANDARD_OS2_PAGES,
} from "@/src/lib/os2-theme-defaults";
import {
  sanitizeBlockStyle,
  validateNavigation,
  validateOS2PageTemplate,
  validateOS2SectionGroup,
  validateOS2SettingsData,
} from "@/src/lib/validate-payload";
import { buildCatalogFromStore, mapCategory } from "@/src/storefront-core/catalog";
import {
  catalogProductToDetailProduct,
  resolveCategoryById,
  resolveCollectionSource,
  resolveDynamicString,
  resolveProductById,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  DEFAULT_STOREFRONT_SURFACE_COPY,
  extractStorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";
import {
  OVERLAY_SETTING_KEYS,
  OVERLAY_TYPE_OPTIONS,
  applyColorAlpha,
  buildOverlayLayerStyles,
  extractOverlayProps,
  resolveOverlayConfig,
} from "@/src/storefront-core/overlay-config";

describe("Code-driven template registry & manifests", () => {
  it("registers default-template and atelier-dawn on unified OS 2.0 loaders", () => {
    assert.equal(isRegisteredTemplate(DEFAULT_TEMPLATE_ID), true);
    assert.equal(isRegisteredTemplate("atelier-dawn"), true);
    assert.equal(isRegisteredTemplate("gents"), true);
    assert.equal(isRegisteredTemplate("msales1"), true);
    assert.equal(isRegisteredTemplate("nonexistent-theme"), false);

    assert.equal(isOS2BundleRegistered(DEFAULT_TEMPLATE_ID), true);
    assert.equal(isOS2BundleRegistered("atelier-dawn"), true);
    assert.equal(isOS2BundleRegistered("gents"), true);
    assert.equal(isOS2BundleRegistered("msales1"), true);

    const manifests = getAllTemplateManifests();
    assert.ok(manifests.length >= 4);

    const defaultTpl = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const atelier = getTemplateManifest("atelier-dawn");
    const gents = getTemplateManifest("gents");
    const msales1 = getTemplateManifest("msales1");
    assert.equal(isOS2Manifest(defaultTpl), true);
    assert.equal(isOS2Manifest(atelier), true);
    assert.equal(isOS2Manifest(gents), true);
    assert.equal(isOS2Manifest(msales1), true);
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

    for (const slug of [DEFAULT_TEMPLATE_ID, "atelier-dawn", "gents", "msales1"]) {
      const manifest = getTemplateManifest(slug);
      assert.ok(isOS2Manifest(manifest), `${slug} should be an OS 2.0 manifest`);

      const defaultHero = buildDefaultSectionInstance(manifest.os2Sections["hero-banner"]);
      assert.equal(defaultHero.type, "hero-banner");
      if (slug === "atelier-dawn" || slug === "gents" || slug === "msales1") {
        assert.ok(Array.isArray(defaultHero.blockOrder) && defaultHero.blockOrder.length > 0);
      } else {
        assert.ok((manifest.os2Sections["hero-banner"].editableNodes?.length ?? 0) > 0);
      }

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

  it("preserves and sanitizes canvas overlays, image_list/alignment settings, and section.canvas Google Fonts", () => {
    const manifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.ok(isOS2Manifest(manifest));

    const homeChecked = validateOS2PageTemplate(
      {
        sections: {
          "hero-1": {
            type: "hero-banner",
            settings: {
              backgroundImages: [
                "https://cdn.example.com/a.jpg",
                "javascript:alert(1)",
                "https://cdn.example.com/b.jpg",
              ],
              position: { desktop: "center", mobile: "left" },
            },
            canvas: {
              content: { "hero-1-headline": "Crafted Essentials" },
              fontFamily: { "hero-1-headline": "'Merriweather', serif" },
              positions: { "hero-1-headline": { desktop: { x: 48, y: 96 } } },
              sizes: { "hero-1-headline": { desktop: { width: 520, height: 110 } } },
              buttonLinks: {
                "hero-1-button-1": "/categories/featured",
                "hero-1-button-bad": "javascript:alert(9)",
              },
              iconProps: {
                "hero-1-badge-icon": { name: "sparkles", size: { desktop: 24 } },
              },
              subSections: {
                "items-group-all": { backgroundImage: "https://cdn.example.com/sub.jpg" },
              },
            },
          },
        },
        order: ["hero-1"],
      },
      manifest,
    );

    assert.equal(homeChecked.ok, true);
    const hero = homeChecked.value?.sections["hero-1"];
    assert.ok(hero);
    assert.deepEqual(hero.settings.backgroundImages, [
      "https://cdn.example.com/a.jpg",
      "https://cdn.example.com/b.jpg",
    ]);
    assert.deepEqual(hero.settings.position, {
      desktop: "center",
      mobile: "left",
    });
    assert.equal(hero.canvas?.content?.["hero-1-headline"], "Crafted Essentials");
    assert.equal(hero.canvas?.positions?.["hero-1-headline"]?.desktop?.x, 48);
    assert.equal(hero.canvas?.sizes?.["hero-1-headline"]?.desktop?.width, 520);
    assert.equal(hero.canvas?.buttonLinks?.["hero-1-button-1"], "/categories/featured");
    assert.equal("hero-1-button-bad" in (hero.canvas?.buttonLinks ?? {}), false);
    assert.equal(hero.canvas?.iconProps?.["hero-1-badge-icon"]?.name, "sparkles");
    assert.equal(
      hero.canvas?.subSections?.["items-group-all"]?.backgroundImage,
      "https://cdn.example.com/sub.jpg",
    );

    const collectedFonts = collectOS2GoogleFonts(
      { headingFont: "Inter, sans-serif", bodyFont: "Inter, sans-serif" },
      [homeChecked.value],
      manifest.googleFonts,
    );
    assert.ok(
      collectedFonts.some((f) => f.includes("Merriweather")),
      "Expected Merriweather from section.canvas.fontFamily in collected Google Fonts",
    );
  });

  it("validates OS 2.0 containers, preserves empty containers, and falls back to manifest defaults for invalid shapes", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const atelierManifest = getTemplateManifest("atelier-dawn");
    assert.ok(isOS2Manifest(defaultManifest));
    assert.ok(isOS2Manifest(atelierManifest));

    // Stale intermediate shapes with unknown section types are rejected
    const staleIntermediateHome = {
      sections: {
        "recent-1": { type: "recent-products", settings: {} },
        "hot-deals-1": { type: "hot-deals", settings: {} },
        "bento-1": { type: "editorial-bento", settings: {} },
      },
      order: ["recent-1", "hot-deals-1", "bento-1"],
    };
    assert.equal(isValidOS2Container(staleIntermediateHome, defaultManifest), false);

    // Intentionally empty OS 2.0 containers remain valid
    const emptyContainer = { sections: {}, order: [] };
    assert.equal(isValidOS2Container(emptyContainer, defaultManifest), true);
    assert.deepEqual(
      resolveOS2PageTemplate(emptyContainer, "home", defaultManifest),
      emptyContainer,
    );

    // Invalid or empty objects fall back to cloned manifest defaults
    const fallbackHome = resolveOS2PageTemplate({}, "home", defaultManifest);
    assert.deepEqual(fallbackHome, defaultManifest.defaultPageTemplates.home);
    assert.notEqual(fallbackHome, defaultManifest.defaultPageTemplates.home);

    const fallbackFooter = resolveOS2SectionGroup(
      null,
      atelierManifest.defaultFooterGroup,
      atelierManifest,
    );
    assert.deepEqual(fallbackFooter, atelierManifest.defaultFooterGroup);
    assert.equal(validateOS2SectionGroup(fallbackFooter, atelierManifest, "footer").ok, true);

    // Already-valid OS 2.0 containers pass through unchanged
    const passthrough = resolveOS2PageTemplate(
      defaultManifest.defaultPageTemplates.home,
      "home",
      defaultManifest,
    );
    assert.deepEqual(passthrough, defaultManifest.defaultPageTemplates.home);
  });

  it("round-trips projectOS2PageIntoFlatSlices <-> packFlatSlicesIntoOS2Containers across about-offer, items-group sub-sections, and cloned sections", () => {
    const manifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.ok(isOS2Manifest(manifest));

    // Seed About page with about-offer content & items-group + cloned hero on Home
    const baseHero = manifest.defaultPageTemplates.home.sections["hero-1"];
    const clonedHero = cloneOS2SectionWithNewId(
      {
        ...baseHero,
        canvas: {
          content: { "hero-1-headline": "Original Headline" },
          positions: { "hero-1-headline": { desktop: { x: 40, y: 80 } } },
        },
      },
      "hero-1",
      "hero_2",
    );
    assert.equal(clonedHero.canvas?.content?.["hero_2-headline"], "Original Headline");
    assert.equal(clonedHero.canvas?.positions?.["hero_2-headline"]?.desktop?.x, 40);

    const seededAbout = JSON.parse(JSON.stringify(manifest.defaultPageTemplates.about));
    seededAbout.sections["about-offer"].canvas = {
      content: { "about-1-offer-title": "Custom Value Prop" },
    };

    const aboutSlices = projectOS2PageIntoFlatSlices(
      manifest.defaultHeaderGroup,
      seededAbout,
      manifest.defaultFooterGroup,
      "about",
    );
    assert.equal(aboutSlices.content["about-1-offer-title"], "Custom Value Prop");

    const packedAbout = packFlatSlicesIntoOS2Containers(
      {
        activeTemplateId: DEFAULT_TEMPLATE_ID,
        activePageKey: "about",
        globalBrand: manifest.brandDefaults,
        navigation: [{ label: "Home", href: "/" }],
        os2SettingsData: { ...manifest.brandDefaults },
        os2HeaderGroup: manifest.defaultHeaderGroup,
        os2FooterGroup: manifest.defaultFooterGroup,
        os2PagesByKey: {
          about: {
            pageKey: "about",
            route: "/about",
            title: "About Us",
            isCustom: false,
            isPublished: true,
            templateJson: seededAbout,
          },
        },
        ...aboutSlices,
        content: {
          ...aboutSlices.content,
          "about-1-offer-title": "Updated Value Prop",
        },
      },
      manifest,
    );
    assert.equal(
      packedAbout.activePageTemplate.sections["about-offer"]?.canvas?.content?.[
        "about-1-offer-title"
      ],
      "Updated Value Prop",
    );

    // Home page round-trip with items-group sub-sections & cloned hero_2
    const seededHome = JSON.parse(JSON.stringify(manifest.defaultPageTemplates.home));
    seededHome.sections["hero_2"] = clonedHero;
    seededHome.order.push("hero_2");
    seededHome.sections["items-group"].canvas = {
      subSections: {
        "items-group-all": { backgroundImage: "https://example.com/all.jpg" },
        "items-group-featured": { overlayStyle: "classic-noir" },
        "items-group-recent": { backgroundImages: ["https://example.com/rec.jpg"] },
      },
    };

    const homeSlices = projectOS2PageIntoFlatSlices(
      manifest.defaultHeaderGroup,
      seededHome,
      manifest.defaultFooterGroup,
      "home",
    );
    const packedHome = packFlatSlicesIntoOS2Containers(
      {
        activeTemplateId: DEFAULT_TEMPLATE_ID,
        activePageKey: "home",
        globalBrand: manifest.brandDefaults,
        navigation: [{ label: "Home", href: "/" }],
        os2SettingsData: { ...manifest.brandDefaults },
        os2HeaderGroup: manifest.defaultHeaderGroup,
        os2FooterGroup: manifest.defaultFooterGroup,
        os2PagesByKey: {
          home: {
            pageKey: "home",
            route: "/",
            title: "Home",
            isCustom: false,
            isPublished: true,
            templateJson: seededHome,
          },
        },
        ...homeSlices,
        content: {
          ...homeSlices.content,
          "hero_2-headline": "Cloned Hero Updated",
        },
      },
      manifest,
    );
    assert.equal(
      packedHome.activePageTemplate.sections["hero_2"]?.canvas?.content?.[
        "hero_2-headline"
      ],
      "Cloned Hero Updated",
    );
    assert.equal(
      packedHome.activePageTemplate.sections["hero_2"]?.canvas?.positions?.[
        "hero_2-headline"
      ]?.desktop?.x,
      40,
    );
    assert.equal(
      packedHome.activePageTemplate.sections["items-group"]?.canvas?.subSections?.[
        "items-group-all"
      ]?.backgroundImage,
      "https://example.com/all.jpg",
    );
    assert.equal(
      packedHome.activePageTemplate.sections["items-group"]?.canvas?.subSections?.[
        "items-group-featured"
      ]?.overlayStyle,
      "classic-noir",
    );
    assert.deepEqual(
      packedHome.activePageTemplate.sections["items-group"]?.canvas?.subSections?.[
        "items-group-recent"
      ]?.backgroundImages,
      ["https://example.com/rec.jpg"],
    );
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

  it("builds deep-cloned OS 2.0 factory defaults for default-template and atelier-dawn while preserving custom page routes", () => {
    for (const slug of [DEFAULT_TEMPLATE_ID, "atelier-dawn", "gents", "msales1"] as const) {
      const manifest = getTemplateManifest(slug);
      assert.ok(isOS2Manifest(manifest));

      const defaults = buildFactoryOS2ThemeDefaults(manifest, [
        {
          pageKey: "page:lookbook",
          route: "/pages/lookbook",
          title: "Lookbook",
          isPublished: false,
        },
      ]);

      const settingsCheck = validateOS2SettingsData(defaults.settingsData, manifest);
      assert.equal(settingsCheck.ok, true, `${slug} settingsData failed validation`);
      assert.equal(defaults.settingsData.primaryColor, manifest.brandDefaults.primaryColor);
      assert.equal(defaults.settingsData.headingFont, manifest.brandDefaults.headingFont);

      assert.deepEqual(
        defaults.navigation,
        DEFAULT_THEME_NAVIGATION.map((n) => ({ ...n })),
      );

      assert.equal(
        validateOS2SectionGroup(defaults.headerGroup, manifest, "header").ok,
        true,
      );
      assert.equal(
        validateOS2SectionGroup(defaults.footerGroup, manifest, "footer").ok,
        true,
      );

      assert.equal(defaults.pages.length, STANDARD_OS2_PAGES.length + 1);
      for (const std of STANDARD_OS2_PAGES) {
        const page = defaults.pages.find((p) => p.pageKey === std.pageKey);
        assert.ok(page, `Missing standard page ${std.pageKey}`);
        assert.equal(page.isCustom, false);
        assert.equal(page.isPublished, true);
        assert.equal(
          validateOS2PageTemplate(page.templateJson, manifest).ok,
          true,
          `${slug} standard page ${std.pageKey} failed validation`,
        );
      }

      const custom = defaults.pages.find((p) => p.pageKey === "page:lookbook");
      assert.ok(custom);
      assert.equal(custom.route, "/pages/lookbook");
      assert.equal(custom.title, "Lookbook");
      assert.equal(custom.isCustom, true);
      assert.equal(custom.isPublished, false);
      assert.deepEqual(custom.templateJson, manifest.defaultCustomPageTemplate);

      // Mutating returned defaults must not mutate manifest source templates
      const originalHeaderOrder = [...manifest.defaultHeaderGroup.order];
      defaults.headerGroup.order.push("mutated-sec");
      assert.deepEqual(manifest.defaultHeaderGroup.order, originalHeaderOrder);

      const homePage = defaults.pages.find((p) => p.pageKey === "home")!;
      const originalHomeOrder = [...manifest.defaultPageTemplates.home.order];
      homePage.templateJson.order.push("mutated-home-sec");
      assert.deepEqual(manifest.defaultPageTemplates.home.order, originalHomeOrder);
    }
  });

  it("validates & round-trips editable navbar settings, navbar nodes, button borders/radii, and button icon styles", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const atelierManifest = getTemplateManifest("atelier-dawn");
    assert.ok(isOS2Manifest(defaultManifest));
    assert.ok(isOS2Manifest(atelierManifest));

    // 1. default-template header-navbar validation + invalid color rejection
    const defaultHeader = validateOS2SectionGroup(
      {
        order: ["navbar-1"],
        sections: {
          "navbar-1": {
            type: "header-navbar",
            settings: {
              barStyle: "full",
              backgroundColor: "#0F0E0D",
              textColor: "#FFFFFF",
              borderColor: "javascript:alert(1)",
              borderWidth: "2px",
              borderRadius: "16px",
              navAlignment: "right",
              brandDisplay: "logo-and-text",
              showSearch: false,
              showCart: true,
              showCta: true,
            },
            canvas: {
              content: {
                "navbar-1-brand": "Atelier Studio",
                "navbar-1-cta": "Order Now",
              },
              buttonRadii: { "navbar-1-cta": "14px" },
              buttonBorderWidths: { "navbar-1-cta": "2px" },
              buttonBorderColors: { "navbar-1-cta": "#FFFFFF" },
              iconProps: {
                "navbar-1-search-icon": { name: "compass", color: "#FFFFFF" },
                "navbar-1-cart-icon": { name: "shopping-bag", size: { desktop: 22 } },
                "navbar-1-cta": {
                  name: "sparkles",
                  position: "left",
                  size: { desktop: 16 },
                  color: "#F59E0B",
                  rotation: 45,
                },
              },
            },
          },
        },
      },
      defaultManifest,
      "header",
    );
    assert.equal(defaultHeader.ok, true);
    const navSec = defaultHeader.value?.sections["navbar-1"];
    assert.ok(navSec);
    assert.equal(navSec.settings.barStyle, "full");
    assert.equal(navSec.settings.backgroundColor, "#0F0E0D");
    assert.equal(navSec.settings.textColor, "#FFFFFF");
    assert.equal(navSec.settings.borderColor, "#e5e7eb");
    assert.equal(navSec.settings.borderWidth, "2px");
    assert.equal(navSec.settings.showCta, true);
    assert.equal(navSec.canvas?.content?.["navbar-1-brand"], "Atelier Studio");
    assert.equal(navSec.canvas?.buttonRadii?.["navbar-1-cta"], "14px");
    assert.equal(navSec.canvas?.iconProps?.["navbar-1-cart-icon"]?.name, "shopping-bag");
    assert.equal(navSec.canvas?.iconProps?.["navbar-1-cta"]?.rotation, 45);

    // 2. Project -> Modify -> Pack round-trip on navbar + hero button border/radius/icon
    const homePage = JSON.parse(
      JSON.stringify(defaultManifest.defaultPageTemplates.home),
    );
    const slices = projectOS2PageIntoFlatSlices(
      defaultHeader.value!,
      homePage,
      defaultManifest.defaultFooterGroup,
      "home",
    );
    assert.equal(slices.content["navbar-1-brand"], "Atelier Studio");
    assert.equal(slices.buttonRadii["navbar-1-cta"], "14px");
    assert.equal(slices.iconProps["navbar-1-cta"]?.name, "sparkles");

    const packed = packFlatSlicesIntoOS2Containers(
      {
        activeTemplateId: DEFAULT_TEMPLATE_ID,
        activePageKey: "home",
        globalBrand: defaultManifest.brandDefaults,
        navigation: [{ label: "Lookbook", href: "/pages/lookbook" }],
        os2SettingsData: { ...defaultManifest.brandDefaults },
        os2HeaderGroup: defaultHeader.value!,
        os2FooterGroup: defaultManifest.defaultFooterGroup,
        os2PagesByKey: {
          home: {
            pageKey: "home",
            route: "/",
            title: "Home",
            isCustom: false,
            isPublished: true,
            templateJson: homePage,
          },
        },
        ...slices,
        buttonRadii: {
          ...slices.buttonRadii,
          "hero-1-button-1": "0px",
          "navbar-1-cta": "9999px",
        },
        buttonBorderWidths: {
          ...slices.buttonBorderWidths,
          "hero-1-button-1": "3px",
        },
        buttonBorderColors: {
          ...slices.buttonBorderColors,
          "hero-1-button-1": "#0F0E0D",
        },
        iconProps: {
          ...slices.iconProps,
          "hero-1-button-2": { name: "none" },
        },
      },
      defaultManifest,
    );
    assert.equal(
      packed.headerGroup.sections["navbar-1"]?.canvas?.buttonRadii?.["navbar-1-cta"],
      "9999px",
    );
    assert.equal(
      packed.activePageTemplate.sections["hero-1"]?.canvas?.buttonRadii?.["hero-1-button-1"],
      "0px",
    );
    assert.equal(
      packed.activePageTemplate.sections["hero-1"]?.canvas?.buttonBorderWidths?.[
        "hero-1-button-1"
      ],
      "3px",
    );
    assert.equal(
      packed.activePageTemplate.sections["hero-1"]?.canvas?.iconProps?.["hero-1-button-2"]?.name,
      "none",
    );
    assert.equal(validateOS2PageTemplate(packed.activePageTemplate, defaultManifest).ok, true);
    assert.equal(validateOS2SectionGroup(packed.headerGroup, defaultManifest, "header").ok, true);

    // 3. atelier-dawn header-navbar settings & OS2BlockStyle border/icon sanitization
    const atelierHeader = validateOS2SectionGroup(
      {
        order: ["header-1"],
        sections: {
          "header-1": {
            type: "header-navbar",
            settings: {
              sticky: false,
              showLogo: true,
              showBrandText: true,
              brandText: "Casa Dawn",
              navAlignment: "left",
              backgroundColor: "#FAF8F5",
              textColor: "#1C1917",
              borderColor: "#E5E7EB",
              showCartButton: true,
              cartIcon: "shopping-bag",
              cartButtonRadius: "9999px",
              ctaLabel: "New Drop",
              ctaHref: "/categories/featured",
              ctaIcon: "sparkles",
            },
          },
        },
      },
      atelierManifest,
      "header",
    );
    assert.equal(atelierHeader.ok, true);
    const aNav = atelierHeader.value?.sections["header-1"];
    assert.equal(aNav?.settings.brandText, "Casa Dawn");
    assert.equal(aNav?.settings.cartIcon, "shopping-bag");
    assert.equal(aNav?.settings.cartButtonRadius, "9999px");
    assert.equal(aNav?.settings.ctaIcon, "sparkles");

    const sanitizedStyle = sanitizeBlockStyle({
      borderWidth: "2px",
      borderColor: "#BC5633",
      borderRadius: "20px",
      iconName: "arrow-up-right",
      iconPosition: "right",
      iconSize: 22,
      iconColor: "#FFFFFF",
      iconRotation: 90,
    });
    assert.deepEqual(sanitizedStyle, {
      borderWidth: "2px",
      borderColor: "#BC5633",
      borderRadius: "20px",
      iconName: "arrow-up-right",
      iconPosition: "right",
      iconSize: 22,
      iconColor: "#FFFFFF",
      iconRotation: 90,
    });
  });

  it("resolves canonical & legacy overlay presets, validates all 8 overlay fields, and round-trips section + card overlays", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const atelierManifest = getTemplateManifest("atelier-dawn");
    assert.ok(isOS2Manifest(defaultManifest));
    assert.ok(isOS2Manifest(atelierManifest));

    // 1. applyColorAlpha + all 8 canonical overlay styles
    assert.equal(applyColorAlpha("#FF0000", 0.5), "rgba(255, 0, 0, 0.5)");
    assert.equal(
      applyColorAlpha("var(--brand-primary)", 0.4),
      "color-mix(in srgb, var(--brand-primary) 40%, transparent)",
    );

    assert.equal(OVERLAY_TYPE_OPTIONS.length, 8);
    for (const opt of OVERLAY_TYPE_OPTIONS) {
      const resolved = resolveOverlayConfig({ style: opt.value, hoverEffect: "reveal" });
      const layer = buildOverlayLayerStyles(resolved);
      if (opt.value === "none") {
        assert.equal(layer, null);
      } else {
        assert.ok(layer, `${opt.value} should produce layer styles`);
        assert.ok(Boolean(layer?.background), `${opt.value} should define background`);
        assert.ok(layer?.hoverClass.includes("group-hover:opacity-100"));
        if (opt.value === "frosted-glass") {
          assert.equal(resolved.blur, 8);
          assert.equal(layer?.backdropFilter, "blur(8px)");
        }
      }
    }

    // 2. Legacy aliases + blur precedence when switching away from frosted-glass
    const noir = resolveOverlayConfig(
      { style: "classic-noir" },
      { defaultStyle: "frosted-glass", defaultOpacity: 55, defaultBlur: 8 },
    );
    assert.equal(noir.style, "scrim");
    assert.equal(noir.opacity, 75);
    assert.equal(noir.blur, 0);

    const warm = resolveOverlayConfig({ style: "warm-cinematic" });
    assert.equal(warm.style, "duotone");
    assert.equal(warm.blendMode, "multiply");
    assert.equal(warm.opacity, 70);

    const glow = resolveOverlayConfig(
      { style: "accent-glow" },
      { brandColor: "#16794F" },
    );
    assert.equal(glow.style, "spotlight");
    assert.equal(glow.secondaryColor, "#16794F");

    const subtle = resolveOverlayConfig({ style: "subtle" });
    assert.equal(subtle.style, "gradient");
    assert.equal(subtle.opacity, 40);

    const switchedCrisp = resolveOverlayConfig(
      { style: "scrim" },
      { defaultStyle: "frosted-glass", defaultOpacity: 55, defaultBlur: 8 },
    );
    assert.equal(switchedCrisp.blur, 0);

    const extracted = extractOverlayProps(
      {
        overlayStyle: "duotone",
        overlayOpacity: 75,
        overlayColor: "#1E293B",
        overlaySecondaryColor: "#BC5633",
        overlayDirection: "to-br",
        overlayBlur: 6,
        overlayBlendMode: "overlay",
        overlayHoverEffect: "darken",
      },
      { defaultStyle: "scrim" },
    );
    assert.deepEqual(extracted, {
      style: "duotone",
      opacity: 75,
      color: "#1E293B",
      secondaryColor: "#BC5633",
      direction: "to-br",
      blur: 6,
      blendMode: "overlay",
      hoverEffect: "darken",
    });

    // 3. validateOS2PageTemplate preserves all 8 overlay fields & rejects invalid values
    const heroDefault = buildDefaultSectionInstance(
      defaultManifest.os2Sections["hero-banner"],
    );
    const itemsDefault = buildDefaultSectionInstance(
      defaultManifest.os2Sections["items-group"],
    );
    const catRailDefault = buildDefaultSectionInstance(
      defaultManifest.os2Sections["categories-rail"],
    );
    const aboutGalleryDefault = buildDefaultSectionInstance(
      defaultManifest.os2Sections["about-gallery"],
    );

    const pageValidation = validateOS2PageTemplate(
      {
        order: ["hero-1", "items-group", "categories-1", "about-gallery"],
        sections: {
          "hero-1": {
            ...heroDefault,
            settings: {
              ...heroDefault.settings,
              overlayStyle: "vignette",
              overlayOpacity: 250,
              overlayColor: "#0F0E0D",
              overlaySecondaryColor: "javascript:alert(1)",
              overlayDirection: "to-tr",
              overlayBlur: 48,
              overlayBlendMode: "soft-light",
              overlayHoverEffect: "lighten",
            },
          },
          "items-group": {
            ...itemsDefault,
            canvas: {
              subSections: {
                "items-group-all": {
                  overlayStyle: "spotlight",
                  overlayOpacity: 70,
                  overlayColor: "#0F0E0D",
                  overlaySecondaryColor: "#BC5633",
                  overlayDirection: "to-tr",
                  overlayBlur: 12,
                  overlayBlendMode: "multiply",
                  overlayHoverEffect: "reveal",
                },
                "items-group-featured": {
                  overlayStyle: "invalid-style",
                  overlayOpacity: -20,
                  overlayColor: "javascript:alert(1)",
                  overlaySecondaryColor: "#FFFFFF",
                  overlayDirection: "diagonal-nope",
                  overlayBlur: 99,
                  overlayBlendMode: "bad-blend",
                  overlayHoverEffect: "spin-around",
                },
              },
            },
          },
          "categories-1": {
            ...catRailDefault,
            settings: {
              ...catRailDefault.settings,
              overlayStyle: "gradient",
              overlayOpacity: 60,
              overlayColor: "#000000",
              overlaySecondaryColor: "#BC5633",
              overlayDirection: "to-t",
              overlayBlur: 2,
              overlayBlendMode: "normal",
              overlayHoverEffect: "reveal",
            },
          },
          "about-gallery": {
            ...aboutGalleryDefault,
            canvas: {
              subSections: {
                "about-gallery-0": {
                  overlayStyle: "frosted-glass",
                  overlayOpacity: 50,
                  overlayColor: "#FFFFFF",
                  overlaySecondaryColor: "#E5E7EB",
                  overlayDirection: "to-b",
                  overlayBlur: 10,
                  overlayBlendMode: "normal",
                  overlayHoverEffect: "darken",
                },
              },
            },
          },
        },
      },
      defaultManifest,
    );

    assert.equal(pageValidation.ok, true);
    const cleanHeroSettings = pageValidation.value?.sections["hero-1"]?.settings;
    assert.equal(cleanHeroSettings?.overlayStyle, "vignette");
    assert.equal(cleanHeroSettings?.overlayOpacity, 100);
    assert.equal(cleanHeroSettings?.overlayColor, "#0F0E0D");
    assert.equal(
      cleanHeroSettings?.overlaySecondaryColor,
      "var(--color-brand-primary, #BC5633)",
    );
    assert.equal(cleanHeroSettings?.overlayDirection, "to-tr");
    assert.equal(cleanHeroSettings?.overlayBlur, 24);
    assert.equal(cleanHeroSettings?.overlayBlendMode, "soft-light");
    assert.equal(cleanHeroSettings?.overlayHoverEffect, "lighten");

    const cleanAllCard =
      pageValidation.value?.sections["items-group"]?.canvas?.subSections?.[
        "items-group-all"
      ];
    for (const k of OVERLAY_SETTING_KEYS) {
      assert.ok(cleanAllCard && k in cleanAllCard, `${k} preserved on bento card`);
    }
    assert.equal(cleanAllCard?.overlayStyle, "spotlight");
    assert.equal(cleanAllCard?.overlayHoverEffect, "reveal");

    const cleanFeaturedCard =
      pageValidation.value?.sections["items-group"]?.canvas?.subSections?.[
        "items-group-featured"
      ];
    assert.equal(cleanFeaturedCard?.overlayStyle, undefined);
    assert.equal(cleanFeaturedCard?.overlayOpacity, 0);
    assert.equal(cleanFeaturedCard?.overlayColor, undefined);
    assert.equal(cleanFeaturedCard?.overlaySecondaryColor, "#FFFFFF");
    assert.equal(cleanFeaturedCard?.overlayDirection, undefined);
    assert.equal(cleanFeaturedCard?.overlayBlur, 24);
    assert.equal(cleanFeaturedCard?.overlayBlendMode, undefined);
    assert.equal(cleanFeaturedCard?.overlayHoverEffect, undefined);

    const cleanGalleryCard =
      pageValidation.value?.sections["about-gallery"]?.canvas?.subSections?.[
        "about-gallery-0"
      ];
    assert.equal(cleanGalleryCard?.overlayStyle, "frosted-glass");
    assert.equal(cleanGalleryCard?.overlayBlur, 10);

    // 4. atelier-dawn hero-banner + category-grid preserve all 8 overlay fields
    const aHero = buildDefaultSectionInstance(
      atelierManifest.os2Sections["hero-banner"],
    );
    const aCat = buildDefaultSectionInstance(
      atelierManifest.os2Sections["category-grid"],
    );
    const atelierValidation = validateOS2PageTemplate(
      {
        order: ["hero-main", "cats-main"],
        sections: {
          "hero-main": {
            ...aHero,
            settings: {
              ...aHero.settings,
              overlayStyle: "duotone",
              overlayOpacity: 60,
              overlayColor: "#0F0E0D",
              overlaySecondaryColor: "#BC5633",
              overlayDirection: "to-br",
              overlayBlur: 4,
              overlayBlendMode: "multiply",
              overlayHoverEffect: "none",
            },
          },
          "cats-main": {
            ...aCat,
            settings: {
              ...aCat.settings,
              overlayStyle: "scrim",
              overlayOpacity: 75,
              overlayColor: "#000000",
              overlaySecondaryColor: "#BC5633",
              overlayDirection: "to-t",
              overlayBlur: 0,
              overlayBlendMode: "normal",
              overlayHoverEffect: "lighten",
            },
          },
        },
      },
      atelierManifest,
    );
    assert.equal(atelierValidation.ok, true);
    assert.equal(
      atelierValidation.value?.sections["hero-main"]?.settings.overlayStyle,
      "duotone",
    );
    assert.equal(
      atelierValidation.value?.sections["cats-main"]?.settings.overlayHoverEffect,
      "lighten",
    );

    // 5. projectOS2PageIntoFlatSlices <-> packFlatSlicesIntoOS2Containers round-trip
    const validatedPage = pageValidation.value!;
    const flat = projectOS2PageIntoFlatSlices(
      defaultManifest.defaultHeaderGroup,
      validatedPage,
      defaultManifest.defaultFooterGroup,
      "home",
    );
    assert.equal(flat.sectionProps["hero-1"]?.overlayStyle, "vignette");
    assert.equal(flat.sectionProps["items-group-all"]?.overlayStyle, "spotlight");
    assert.equal(flat.sectionProps["items-group-all"]?.overlayHoverEffect, "reveal");

    const repacked = packFlatSlicesIntoOS2Containers(
      {
        activeTemplateId: DEFAULT_TEMPLATE_ID,
        activePageKey: "home",
        globalBrand: defaultManifest.brandDefaults,
        navigation: [...DEFAULT_THEME_NAVIGATION],
        os2SettingsData: { ...defaultManifest.brandDefaults },
        os2HeaderGroup: defaultManifest.defaultHeaderGroup,
        os2FooterGroup: defaultManifest.defaultFooterGroup,
        os2PagesByKey: {
          home: {
            pageKey: "home",
            route: "/",
            title: "Home",
            isCustom: false,
            isPublished: true,
            templateJson: validatedPage,
          },
        },
        ...flat,
      },
      defaultManifest,
    );
    assert.equal(
      repacked.activePageTemplate.sections["hero-1"]?.settings.overlayStyle,
      "vignette",
    );
    assert.equal(
      repacked.activePageTemplate.sections["items-group"]?.canvas?.subSections?.[
        "items-group-all"
      ]?.overlayStyle,
      "spotlight",
    );
    assert.equal(
      repacked.activePageTemplate.sections["items-group"]?.canvas?.subSections?.[
        "items-group-all"
      ]?.overlayBlur,
      12,
    );
  });

  it("round-trips hero copy, brand colors, section settings, sub-section settings, and navigation through OS 2.0 packing and server validation", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.equal(isOS2Manifest(defaultManifest), true);
    if (!isOS2Manifest(defaultManifest)) {
      throw new Error("Expected OS 2.0 manifest");
    }

    const homeTemplate = structuredClone(
      defaultManifest.defaultPageTemplates.home,
    );
    const flat = projectOS2PageIntoFlatSlices(
      defaultManifest.defaultHeaderGroup,
      homeTemplate,
      defaultManifest.defaultFooterGroup,
      "home",
    );

    const packed = packFlatSlicesIntoOS2Containers(
      {
        activeTemplateId: DEFAULT_TEMPLATE_ID,
        activePageKey: "home",
        globalBrand: {
          ...defaultManifest.brandDefaults,
          primaryColor: "#115E59",
          backgroundColor: "#F9FAFB",
          borderRadius: "pill",
        },
        navigation: [
          { label: "Home", href: "/" },
          { label: "Collections", href: "/categories" },
        ],
        os2SettingsData: {
          ...defaultManifest.brandDefaults,
          primaryColor: "#115E59",
          backgroundColor: "#F9FAFB",
          borderRadius: "pill",
        },
        os2HeaderGroup: defaultManifest.defaultHeaderGroup,
        os2FooterGroup: defaultManifest.defaultFooterGroup,
        os2PagesByKey: {
          home: {
            pageKey: "home",
            route: "/",
            title: "Home",
            isCustom: false,
            isPublished: true,
            templateJson: homeTemplate,
          },
        },
        ...flat,
        content: {
          ...flat.content,
          "hero-1-headline": "Fresh Harvest Drops",
          "hero-1-button-1": "Browse Goods",
        },
        buttonLinks: {
          ...flat.buttonLinks,
          "hero-1-button-1": "/categories/featured",
        },
        sectionProps: {
          ...flat.sectionProps,
          "hero-1": {
            ...(flat.sectionProps["hero-1"] ?? {}),
            position: "center",
          },
          "items-group-all": {
            ...(flat.sectionProps["items-group-all"] ?? {}),
            href: "/categories",
            overlayStyle: "vignette",
          },
          "footer-1": {
            ...(flat.sectionProps["footer-1"] ?? {}),
            copyrightText: "Custom Store Copyright",
          },
        },
      },
      defaultManifest,
    );

    const settingsRes = validateOS2SettingsData(
      packed.settingsData,
      defaultManifest,
    );
    const navRes = validateNavigation(packed.navigation);
    const headerRes = validateOS2SectionGroup(
      packed.headerGroup,
      defaultManifest,
      "header",
    );
    const footerRes = validateOS2SectionGroup(
      packed.footerGroup,
      defaultManifest,
      "footer",
    );
    const pageRes = validateOS2PageTemplate(
      packed.activePageTemplate,
      defaultManifest,
    );

    assert.equal(settingsRes.ok, true);
    assert.equal(settingsRes.value?.primaryColor, "#115E59");
    assert.equal(settingsRes.value?.borderRadius, "pill");

    assert.equal(navRes.ok, true);
    assert.deepEqual(navRes.value, [
      { label: "Home", href: "/" },
      { label: "Collections", href: "/categories" },
    ]);

    assert.equal(headerRes.ok, true);
    assert.equal(footerRes.ok, true);
    assert.equal(
      footerRes.value?.sections["footer-1"]?.settings.copyrightText,
      "Custom Store Copyright",
    );

    assert.equal(pageRes.ok, true);
    assert.equal(
      pageRes.value?.sections["hero-1"]?.settings.position,
      "center",
    );
    assert.equal(
      pageRes.value?.sections["hero-1"]?.canvas?.content?.["hero-1-headline"],
      "Fresh Harvest Drops",
    );
    assert.equal(
      pageRes.value?.sections["hero-1"]?.canvas?.buttonLinks?.["hero-1-button-1"],
      "/categories/featured",
    );
    assert.equal(
      pageRes.value?.sections["items-group"]?.canvas?.subSections?.[
        "items-group-all"
      ]?.overlayStyle,
      "vignette",
    );
  });

  it("builds factory defaults for a single active page while preserving header and footer customizations", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const atelierManifest = getTemplateManifest("atelier-dawn");
    if (!isOS2Manifest(defaultManifest) || !isOS2Manifest(atelierManifest)) {
      throw new Error("Expected OS 2.0 manifests");
    }

    for (const std of STANDARD_OS2_PAGES) {
      const defCopy = buildFactoryOS2PageTemplate(defaultManifest, std.pageKey);
      const atlCopy = buildFactoryOS2PageTemplate(atelierManifest, std.pageKey);
      assert.deepEqual(
        defCopy,
        defaultManifest.defaultPageTemplates[std.pageKey as StandardPageKey],
      );
      assert.deepEqual(
        atlCopy,
        atelierManifest.defaultPageTemplates[std.pageKey as StandardPageKey],
      );
      assert.notEqual(
        defCopy,
        defaultManifest.defaultPageTemplates[std.pageKey as StandardPageKey],
      );
    }

    const customDefault = buildFactoryOS2PageTemplate(
      defaultManifest,
      "page:lookbook",
    );
    const customAtelier = buildFactoryOS2PageTemplate(
      atelierManifest,
      "page:lookbook",
    );
    assert.deepEqual(customDefault, defaultManifest.defaultCustomPageTemplate);
    assert.deepEqual(customAtelier, atelierManifest.defaultCustomPageTemplate);

    const customHeader = structuredClone(defaultManifest.defaultHeaderGroup);
    customHeader.sections["navbar-1"].settings.backgroundColor = "#111827";
    const customFooter = structuredClone(defaultManifest.defaultFooterGroup);
    customFooter.sections["footer-1"].settings.copyrightText = "Preserved";

    const resetAbout = buildFactoryOS2PageTemplate(defaultManifest, "about");
    const projected = projectOS2PageIntoFlatSlices(
      customHeader,
      resetAbout,
      customFooter,
      "about",
    );

    assert.deepEqual(projected.content, {});
    assert.equal(
      projected.sectionProps["navbar-1"]?.backgroundColor,
      "#111827",
    );
    assert.equal(
      projected.sectionProps["footer-1"]?.copyrightText,
      "Preserved",
    );
    assert.deepEqual(projected.pageSections.about, resetAbout.order);
  });

  it("enforces default-template v1 parity, brand-inheriting color defaults, about-offer duplication scoping, and empty-store source rules", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.equal(isOS2Manifest(defaultManifest), true);
    if (!isOS2Manifest(defaultManifest)) {
      throw new Error("Expected OS 2.0 manifest");
    }

    // 1. categories-index and category-detail default templates use scrim/75 (never classic-noir)
    const catsIdxSettings =
      defaultManifest.defaultPageTemplates["categories-index"].sections["categories-page-1"]
        ?.settings;
    assert.equal(catsIdxSettings?.overlayStyle, "scrim");
    assert.equal(catsIdxSettings?.overlayOpacity, 75);

    const catDetailSettings =
      defaultManifest.defaultPageTemplates["category-detail"].sections["category-detail-1"]
        ?.settings;
    assert.equal(catDetailSettings?.overlayStyle, "scrim");
    assert.equal(catDetailSettings?.overlayOpacity, 75);

    // 2. Default header, footer, and page sections inherit brand colors via "" and validate cleanly
    const navbarSettings = defaultManifest.defaultHeaderGroup.sections["navbar-1"]?.settings;
    assert.equal(navbarSettings?.backgroundColor, "");
    assert.equal(navbarSettings?.textColor, "");
    assert.equal(navbarSettings?.borderColor, "#e5e7eb");

    const footerSettings = defaultManifest.defaultFooterGroup.sections["footer-1"]?.settings;
    assert.equal(footerSettings?.backgroundColor, "");
    assert.equal(footerSettings?.borderColor, "#e5e7eb");

    const homeSections = defaultManifest.defaultPageTemplates.home.sections;
    assert.equal(homeSections["items-group"]?.settings.backgroundColor, "");
    assert.equal(homeSections["featured-1"]?.settings.backgroundColor, "");
    assert.equal(homeSections["categories-1"]?.settings.backgroundColor, "");
    assert.equal(
      defaultManifest.defaultPageTemplates["product-detail"].sections["product-detail-1"]
        ?.settings.backgroundColor,
      "",
    );
    assert.equal(
      defaultManifest.defaultCustomPageTemplate.sections["custom-richtext"]?.settings
        .backgroundColor,
      "",
    );

    assert.equal(
      validateOS2SectionGroup(defaultManifest.defaultHeaderGroup, defaultManifest, "header")
        .ok,
      true,
    );
    assert.equal(
      validateOS2SectionGroup(defaultManifest.defaultFooterGroup, defaultManifest, "footer")
        .ok,
      true,
    );
    for (const std of STANDARD_OS2_PAGES) {
      assert.equal(
        validateOS2PageTemplate(
          defaultManifest.defaultPageTemplates[std.pageKey as StandardPageKey],
          defaultManifest,
        ).ok,
        true,
        `${std.pageKey} factory template should pass validation`,
      );
    }

    // 3. about-offer retains about-1-* node IDs on default instance and scopes clones cleanly
    const aboutOfferSource =
      structuredClone(defaultManifest.defaultPageTemplates.about.sections["about-offer"]);
    assert.ok(aboutOfferSource);
    aboutOfferSource.canvas = {
      content: {
        "about-1-offer-title": "Curated Pieces",
        "about-1-offer-desc": "Designed for daily wear",
      },
    };

    const defaultSchema = getOS2SectionDynamicSchema(
      "about-offer",
      aboutOfferSource,
      defaultManifest,
    );
    assert.ok(defaultSchema);
    assert.deepEqual(
      defaultSchema.editableNodes.map((n) => n.id),
      [
        "about-1-challenge-label",
        "about-1-offer-title",
        "about-1-offer-desc",
        "about-1-offer-story",
      ],
    );

    const clonedAboutOffer = cloneOS2SectionWithNewId(
      aboutOfferSource,
      "about-offer",
      "about-offer-2",
    );
    const clonedSchema = getOS2SectionDynamicSchema(
      "about-offer-2",
      clonedAboutOffer,
      defaultManifest,
    );
    assert.ok(clonedSchema);
    assert.deepEqual(
      clonedSchema.editableNodes.map((n) => n.id),
      [
        "about-offer-2-challenge-label",
        "about-offer-2-offer-title",
        "about-offer-2-offer-desc",
        "about-offer-2-offer-story",
      ],
    );
    assert.equal(
      clonedAboutOffer.canvas?.content?.["about-offer-2-offer-title"],
      "Curated Pieces",
    );
    assert.equal(clonedAboutOffer.canvas?.content?.["about-1-offer-title"], undefined);

    // 4. Empty store resolution stays empty in live mode and falls back in editor/preview
    const emptyCatalog: StoreCatalogData = {
      success: true,
      storeId: "empty-store",
      storeName: "Empty Store",
      products: [],
      categories: [],
      featuredProducts: [],
      hotDeals: [],
      recentProducts: [],
      counts: { products: 0, categories: 0, featured: 0, hotDeals: 0, recent: 0 },
    };
    assert.deepEqual(
      resolveCollectionSource("all", emptyCatalog, { usePreviewFallback: false }),
      [],
    );
    assert.ok(
      resolveCollectionSource("all", emptyCatalog, { usePreviewFallback: true }).length > 0,
    );
    assert.deepEqual(resolveStoreCategories(emptyCatalog, false), []);
    assert.ok(resolveStoreCategories(emptyCatalog, true).length > 0);
  });

  it("preserves multi-image galleries, flattened options, and category descriptions across buildCatalogFromStore and catalogProductToDetailProduct", () => {
    const built = buildCatalogFromStore({
      id: "store-1",
      store_name: "Loom House",
      categories: [
        {
          id: "cat-1",
          name: "Outerwear",
          slug: "outerwear",
          description: "Tailored coats and overshirts.",
          image: "https://example.com/cat.jpg",
        },
      ],
      products: [
        {
          id: "prod-1",
          slug: "linen-overshirt",
          name: "Linen Overshirt",
          description: "Breathable weave.",
          price: 45000,
          discountPrice: 38500,
          quantity: 7,
          availability: true,
          categoryId: "cat-1",
          category: { name: "Outerwear" },
          images: [
            { url: "https://example.com/1.jpg", isThumbnail: true },
            { url: "https://example.com/2.jpg", isThumbnail: false },
          ],
          options: [{ id: "opt-size", options: ["Medium:0", "Large:2500"] }],
        },
      ],
    });

    assert.equal(built.products.length, 1);
    const detail = catalogProductToDetailProduct(built.products[0]);
    assert.equal(detail.images.length, 2);
    assert.equal(detail.images[1].image, "https://example.com/2.jpg");
    assert.deepEqual(detail.options, [
      { id: "opt-size-Medium", name: "Medium", price: 0 },
      { id: "opt-size-Large", name: "Large", price: 2500 },
    ]);

    const mappedCategory = mapCategory(built.categories[0]);
    assert.equal(mappedCategory.description, "Tailored coats and overshirts.");
  });

  it("unifies freeform canvas node synthesis, block-level cloning, and round-trip packing across atelier-dawn and gents", () => {
    for (const slug of ["atelier-dawn", "gents"] as const) {
      const manifest = getTemplateManifest(slug);
      assert.ok(isOS2Manifest(manifest));

      const homeTemplate = JSON.parse(
        JSON.stringify(manifest.defaultPageTemplates.home),
      );
      const heroId = "hero-main";
      const heroInst = homeTemplate.sections[heroId];
      assert.ok(heroInst, `${slug} should have hero-main`);

      // 1. Dynamic schema synthesizes block-level canvas nodes automatically
      const heroSchema = getOS2SectionDynamicSchema(heroId, heroInst, manifest);
      assert.ok(heroSchema);
      const headingBlockId = heroInst.blockOrder.find(
        (id: string) => heroInst.blocks[id]?.type === "heading",
      );
      const buttonBlockId = heroInst.blockOrder.find(
        (id: string) => heroInst.blocks[id]?.type === "buttons",
      );
      assert.ok(headingBlockId && buttonBlockId);
      const headingNodeId = `${heroId}-${headingBlockId}-text`;
      const buttonNodeId = `${heroId}-${buttonBlockId}-primary`;
      assert.ok(
        heroSchema.editableNodes.some((n) => n.id === headingNodeId),
        `${slug} missing synthesized node ${headingNodeId}`,
      );
      assert.ok(
        heroSchema.editableNodes.some((n) => n.id === buttonNodeId),
        `${slug} missing synthesized node ${buttonNodeId}`,
      );

      // 2. $section-... manifest editableNodes remap to concrete sectionId
      const headerId = manifest.defaultHeaderGroup.order.find(
        (id) => manifest.defaultHeaderGroup.sections[id]?.type === "header-navbar",
      );
      assert.ok(headerId);
      const headerSchema = getOS2SectionDynamicSchema(
        headerId,
        manifest.defaultHeaderGroup.sections[headerId],
        manifest,
      );
      assert.ok(
        headerSchema?.editableNodes.some((n) => n.id === `${headerId}-brand`),
        `${slug} missing remapped ${headerId}-brand node`,
      );

      // 3. Project -> Modify -> Pack -> Validate round-trip preserves freeform canvas edits
      heroInst.canvas = {
        content: { [headingNodeId]: "Unified Canvas Heading" },
        positions: { [headingNodeId]: { desktop: { x: 24, y: 12 } } },
        sizes: { [headingNodeId]: { desktop: { width: 540, height: 120, fontScale: 1 } } },
        buttonBackgrounds: { [buttonNodeId]: "#BC5633" },
      };

      const slices = projectOS2PageIntoFlatSlices(
        manifest.defaultHeaderGroup,
        homeTemplate,
        manifest.defaultFooterGroup,
        "home",
      );
      assert.equal(slices.content[headingNodeId], "Unified Canvas Heading");
      assert.equal(slices.buttonBackgrounds[buttonNodeId], "#BC5633");

      const packed = packFlatSlicesIntoOS2Containers(
        {
          activeTemplateId: slug,
          activePageKey: "home",
          globalBrand: manifest.brandDefaults,
          navigation: [{ label: "Home", href: "/" }],
          os2SettingsData: { ...manifest.brandDefaults },
          os2HeaderGroup: manifest.defaultHeaderGroup,
          os2FooterGroup: manifest.defaultFooterGroup,
          os2PagesByKey: {
            home: {
              pageKey: "home",
              route: "/",
              title: "Home",
              isCustom: false,
              isPublished: true,
              templateJson: homeTemplate,
            },
          },
          ...slices,
          content: {
            ...slices.content,
            [headingNodeId]: "Updated Freeform Heading",
          },
        },
        manifest,
      );
      const packedHero = packed.activePageTemplate.sections[heroId];
      assert.equal(
        packedHero?.canvas?.content?.[headingNodeId],
        "Updated Freeform Heading",
      );
      assert.equal(
        packedHero?.canvas?.positions?.[headingNodeId]?.desktop?.x,
        24,
      );
      assert.equal(
        packedHero?.canvas?.sizes?.[headingNodeId]?.desktop?.width,
        540,
      );
      assert.equal(
        packedHero?.canvas?.buttonBackgrounds?.[buttonNodeId],
        "#BC5633",
      );
      assert.equal(
        validateOS2PageTemplate(packed.activePageTemplate, manifest).ok,
        true,
      );

      // 4. cloneOS2SectionWithNewId remaps both section prefix and block IDs in canvas overlay
      const clonedHero = cloneOS2SectionWithNewId(packedHero!, heroId, "hero_copy");
      const clonedHeadingBlockId = clonedHero.blockOrder?.find(
        (id) => clonedHero.blocks?.[id]?.type === "heading",
      );
      assert.ok(clonedHeadingBlockId);
      assert.notEqual(clonedHeadingBlockId, headingBlockId);
      const clonedHeadingNodeId = `hero_copy-${clonedHeadingBlockId}-text`;
      assert.equal(
        clonedHero.canvas?.content?.[clonedHeadingNodeId],
        "Updated Freeform Heading",
      );
      assert.equal(
        clonedHero.canvas?.positions?.[clonedHeadingNodeId]?.desktop?.x,
        24,
      );
    }
  });

  it("exposes editable markers, accent glyphs, and sub-12px icon sizing on gents", () => {
    const manifest = getTemplateManifest("gents");
    assert.ok(isOS2Manifest(manifest));

    const homeTemplate = JSON.parse(
      JSON.stringify(manifest.defaultPageTemplates.home),
    );
    const aboutTemplate = JSON.parse(
      JSON.stringify(manifest.defaultPageTemplates.about),
    );
    const categoriesIndexTemplate = JSON.parse(
      JSON.stringify(manifest.defaultPageTemplates["categories-index"]),
    );
    const categoryDetailTemplate = JSON.parse(
      JSON.stringify(manifest.defaultPageTemplates["category-detail"]),
    );
    const productDetailTemplate = JSON.parse(
      JSON.stringify(manifest.defaultPageTemplates["product-detail"]),
    );

    const spotlightSchema = getOS2SectionDynamicSchema(
      "spotlight-grooming",
      homeTemplate.sections["spotlight-grooming"],
      manifest,
    );
    const markerNode = spotlightSchema?.editableNodes.find(
      (n) => n.id === "spotlight-grooming-cta-marker",
    );
    assert.ok(markerNode, "spotlight-grooming should expose cta-marker node");
    assert.equal(markerNode.kind, "icon");
    assert.equal(markerNode.defaultIconName, "square");

    const flashSaleSchema = getOS2SectionDynamicSchema(
      "rail-flash-sale",
      homeTemplate.sections["rail-flash-sale"],
      manifest,
    );
    assert.ok(
      flashSaleSchema?.editableNodes.some(
        (n) => n.id === "rail-flash-sale-pulse-dot" && n.kind === "icon",
      ),
      "rail-flash-sale with showPulseDot should expose pulse-dot icon node",
    );

    const newArrivalsSchema = getOS2SectionDynamicSchema(
      "rail-new-arrivals",
      homeTemplate.sections["rail-new-arrivals"],
      manifest,
    );
    assert.equal(
      newArrivalsSchema?.editableNodes.some(
        (n) => n.id === "rail-new-arrivals-pulse-dot",
      ),
      false,
      "rail-new-arrivals without showPulseDot should not expose pulse-dot node",
    );

    const valuesSchema = getOS2SectionDynamicSchema(
      "values-main",
      homeTemplate.sections["values-main"],
      manifest,
    );
    assert.ok(
      valuesSchema?.editableNodes.some(
        (n) => n.id === "values-main-val-1-icon" && n.kind === "icon",
      ),
      "values-main should synthesize block icon nodes",
    );

    const socialSchema = getOS2SectionDynamicSchema(
      "social-gallery",
      homeTemplate.sections["social-gallery"],
      manifest,
    );
    assert.ok(
      socialSchema?.editableNodes.some(
        (n) => n.id === "social-gallery-icon" && n.kind === "icon",
      ),
      "social-gallery should expose social icon node",
    );

    const lookbookSchema = getOS2SectionDynamicSchema(
      "lookbook-resort",
      homeTemplate.sections["lookbook-resort"],
      manifest,
    );
    assert.ok(
      lookbookSchema?.editableNodes.some(
        (n) => n.id === "lookbook-resort-slash",
      ),
      "lookbook-resort should expose slash accent node",
    );
    assert.ok(
      lookbookSchema?.editableNodes.some(
        (n) => n.id === "lookbook-resort-edition",
      ),
      "lookbook-resort should expose edition tag node",
    );

    const aboutSchema = getOS2SectionDynamicSchema(
      "about-core",
      aboutTemplate.sections["about-core"],
      manifest,
    );
    for (const expectedId of [
      "about-core-philosophy-marker",
      "about-core-pillar-1-icon",
      "about-core-pillar-2-icon",
      "about-core-pillar-3-icon",
    ]) {
      assert.ok(
        aboutSchema?.editableNodes.some(
          (n) => n.id === expectedId && n.kind === "icon",
        ),
        `about-core missing icon node ${expectedId}`,
      );
    }

    const catIndexId = categoriesIndexTemplate.order[0];
    const catIndexSchema = getOS2SectionDynamicSchema(
      catIndexId,
      categoriesIndexTemplate.sections[catIndexId],
      manifest,
    );
    assert.ok(
      catIndexSchema?.editableNodes.some(
        (n) => n.id === `${catIndexId}-eyebrow-icon` && n.kind === "icon",
      ),
    );
    assert.ok(
      catIndexSchema?.editableNodes.some(
        (n) => n.id === `${catIndexId}-eyebrow`,
      ),
    );

    const catDetailId = categoryDetailTemplate.order[0];
    const catDetailSchema = getOS2SectionDynamicSchema(
      catDetailId,
      categoryDetailTemplate.sections[catDetailId],
      manifest,
    );
    assert.ok(
      catDetailSchema?.editableNodes.some(
        (n) => n.id === `${catDetailId}-eyebrow-icon` && n.kind === "icon",
      ),
    );

    const productId = productDetailTemplate.order[0];
    const productSchema = getOS2SectionDynamicSchema(
      productId,
      productDetailTemplate.sections[productId],
      manifest,
    );
    for (const suffix of [
      "trust-1-icon",
      "trust-1-label",
      "trust-2-icon",
      "trust-2-label",
    ]) {
      assert.ok(
        productSchema?.editableNodes.some(
          (n) => n.id === `${productId}-${suffix}`,
        ),
        `main-product missing ${productId}-${suffix}`,
      );
    }

    // Round-trip sub-12px marker icon props & sizes without clamping to 12px
    const markerId = "spotlight-grooming-cta-marker";
    homeTemplate.sections["spotlight-grooming"].canvas = {
      iconProps: {
        [markerId]: {
          name: "dot",
          color: "#BC5633",
          size: { desktop: 6, mobile: 6 },
        },
      },
      sizes: {
        [markerId]: { desktop: { width: 8, height: 8, fontScale: 1 } },
      },
    };

    const slices = projectOS2PageIntoFlatSlices(
      manifest.defaultHeaderGroup,
      homeTemplate,
      manifest.defaultFooterGroup,
      "home",
    );
    const packed = packFlatSlicesIntoOS2Containers(
      {
        activeTemplateId: "gents",
        activePageKey: "home",
        globalBrand: manifest.brandDefaults,
        navigation: [{ label: "Home", href: "/" }],
        os2SettingsData: { ...manifest.brandDefaults },
        os2HeaderGroup: manifest.defaultHeaderGroup,
        os2FooterGroup: manifest.defaultFooterGroup,
        os2PagesByKey: {
          home: {
            pageKey: "home",
            route: "/",
            title: "Home",
            isCustom: false,
            isPublished: true,
            templateJson: homeTemplate,
          },
        },
        ...slices,
      },
      manifest,
    );
    const validated = validateOS2PageTemplate(
      packed.activePageTemplate,
      manifest,
    );
    assert.equal(validated.ok, true);
    const savedSpotlight = validated.value?.sections["spotlight-grooming"];
    assert.equal(savedSpotlight?.canvas?.iconProps?.[markerId]?.name, "dot");
    assert.equal(
      savedSpotlight?.canvas?.iconProps?.[markerId]?.color,
      "#BC5633",
    );
    assert.equal(
      savedSpotlight?.canvas?.iconProps?.[markerId]?.size?.desktop,
      6,
    );
    assert.equal(
      savedSpotlight?.canvas?.iconProps?.[markerId]?.size?.mobile,
      6,
    );
    assert.equal(
      savedSpotlight?.canvas?.sizes?.[markerId]?.desktop?.width,
      8,
    );
    assert.equal(
      savedSpotlight?.canvas?.sizes?.[markerId]?.desktop?.height,
      8,
    );

    const clonedSpotlight = cloneOS2SectionWithNewId(
      savedSpotlight!,
      "spotlight-grooming",
      "spotlight_copy",
    );
    assert.equal(
      clonedSpotlight.canvas?.iconProps?.["spotlight_copy-cta-marker"]?.name,
      "dot",
    );
    assert.equal(
      clonedSpotlight.canvas?.sizes?.["spotlight_copy-cta-marker"]?.desktop
        ?.width,
      8,
    );
  });
});

describe("Editable image settings validation across all templates", () => {
  it("validates and persists logoUrl on header-navbar and rejects unsafe URLs", () => {
    for (const slug of [DEFAULT_TEMPLATE_ID, "atelier-dawn", "gents", "msales1"]) {
      const manifest = getTemplateManifest(slug);
      assert.ok(isOS2Manifest(manifest));
      const navbarSchema = manifest.os2Sections["header-navbar"];
      assert.ok(
        navbarSchema.settings.some(
          (s) => s.id === "logoUrl" && s.type === "image_picker",
        ),
        `${slug} header-navbar should declare logoUrl image_picker setting`,
      );

      const safeResult = validateOS2SectionGroup(
        {
          order: ["header-1"],
          sections: {
            "header-1": {
              type: "header-navbar",
              settings: {
                logoUrl: "https://cdn.example.com/custom-logo.png",
              },
            },
          },
        },
        manifest,
        "header",
      );
      assert.equal(safeResult.ok, true);
      assert.equal(
        safeResult.value?.sections["header-1"]?.settings.logoUrl,
        "https://cdn.example.com/custom-logo.png",
      );

      const unsafeResult = validateOS2SectionGroup(
        {
          order: ["header-1"],
          sections: {
            "header-1": {
              type: "header-navbar",
              settings: {
                logoUrl: "javascript:alert(1)",
              },
            },
          },
        },
        manifest,
        "header",
      );
      assert.equal(unsafeResult.ok, true);
      assert.equal(
        unsafeResult.value?.sections["header-1"]?.settings.logoUrl,
        "",
      );
    }
  });

  it("preserves all editable image fields across default-template, atelier-dawn, and gents", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.ok(isOS2Manifest(defaultManifest));
    const defaultValidated = validateOS2PageTemplate(
      {
        order: ["hero-1"],
        sections: {
          "hero-1": {
            type: "hero-banner",
            settings: {
              backgroundImage: "https://cdn.example.com/hero.jpg",
              backgroundImages: [
                "https://cdn.example.com/hero-1.jpg",
                "https://cdn.example.com/hero-2.jpg",
              ],
            },
          },
        },
      },
      defaultManifest,
    );
    assert.equal(defaultValidated.ok, true);
    assert.equal(
      defaultValidated.value?.sections["hero-1"]?.settings.backgroundImage,
      "https://cdn.example.com/hero.jpg",
    );
    assert.deepEqual(
      defaultValidated.value?.sections["hero-1"]?.settings.backgroundImages,
      [
        "https://cdn.example.com/hero-1.jpg",
        "https://cdn.example.com/hero-2.jpg",
      ],
    );

    const atelierManifest = getTemplateManifest("atelier-dawn");
    assert.ok(isOS2Manifest(atelierManifest));
    const atelierValidated = validateOS2PageTemplate(
      {
        order: ["hero-1", "iwt-1", "about-1"],
        sections: {
          "hero-1": {
            type: "hero-banner",
            settings: { backgroundImage: "https://cdn.example.com/a-hero.jpg" },
          },
          "iwt-1": {
            type: "image-with-text",
            settings: { imageUrl: "https://cdn.example.com/a-feature.jpg" },
          },
          "about-1": {
            type: "main-about",
            settings: { coverImage: "https://cdn.example.com/a-cover.jpg" },
          },
        },
      },
      atelierManifest,
    );
    assert.equal(atelierValidated.ok, true);
    assert.equal(
      atelierValidated.value?.sections["hero-1"]?.settings.backgroundImage,
      "https://cdn.example.com/a-hero.jpg",
    );
    assert.equal(
      atelierValidated.value?.sections["iwt-1"]?.settings.imageUrl,
      "https://cdn.example.com/a-feature.jpg",
    );
    assert.equal(
      atelierValidated.value?.sections["about-1"]?.settings.coverImage,
      "https://cdn.example.com/a-cover.jpg",
    );

    const gentsManifest = getTemplateManifest("gents");
    assert.ok(isOS2Manifest(gentsManifest));
    const gentsValidated = validateOS2PageTemplate(
      {
        order: ["hero-1", "spot-1", "dual-1", "about-1"],
        sections: {
          "hero-1": {
            type: "hero-banner",
            settings: { backgroundImage: "https://cdn.example.com/g-hero.jpg" },
          },
          "spot-1": {
            type: "editorial-spotlight",
            settings: { imageUrl: "https://cdn.example.com/g-spot.jpg" },
          },
          "dual-1": {
            type: "dual-lookbook",
            settings: {
              image1Url: "https://cdn.example.com/g-look1.jpg",
              image2Url: "https://cdn.example.com/g-look2.jpg",
            },
          },
          "about-1": {
            type: "main-about",
            settings: {
              heroImage: "https://cdn.example.com/g-about-hero.jpg",
              philosophyImage: "https://cdn.example.com/g-philosophy.jpg",
            },
          },
        },
      },
      gentsManifest,
    );
    assert.equal(gentsValidated.ok, true);
    assert.equal(
      gentsValidated.value?.sections["hero-1"]?.settings.backgroundImage,
      "https://cdn.example.com/g-hero.jpg",
    );
    assert.equal(
      gentsValidated.value?.sections["spot-1"]?.settings.imageUrl,
      "https://cdn.example.com/g-spot.jpg",
    );
    assert.equal(
      gentsValidated.value?.sections["dual-1"]?.settings.image1Url,
      "https://cdn.example.com/g-look1.jpg",
    );
    assert.equal(
      gentsValidated.value?.sections["dual-1"]?.settings.image2Url,
      "https://cdn.example.com/g-look2.jpg",
    );
    assert.equal(
      gentsValidated.value?.sections["about-1"]?.settings.heroImage,
      "https://cdn.example.com/g-about-hero.jpg",
    );
    assert.equal(
      gentsValidated.value?.sections["about-1"]?.settings.philosophyImage,
      "https://cdn.example.com/g-philosophy.jpg",
    );
  });
});

describe("Expanded customizability, social links, surface copy, and section spacing", () => {
  it("validates factory defaults and new social/surface/spacing settings across all 3 templates", () => {
    for (const slug of [DEFAULT_TEMPLATE_ID, "atelier-dawn", "gents", "msales1"]) {
      const manifest = getTemplateManifest(slug);
      assert.ok(isOS2Manifest(manifest), `${slug} must be OS 2.0`);

      const defaults = buildFactoryOS2ThemeDefaults(manifest);
      const settingsRes = validateOS2SettingsData(defaults.settingsData, manifest);
      assert.equal(settingsRes.ok, true, `${slug} factory settings must validate`);

      const customSettingsRes = validateOS2SettingsData(
        {
          ...defaults.settingsData,
          containerWidth: "1320px",
          sectionSpacing: "spacious",
          cartHeading: "Your Selection",
          checkoutAnnouncement: "Same-day dispatch before 2 PM",
          checkoutShowDeliveryNote: false,
          maintenanceHeading: "Refreshing the shop",
          unavailableHeading: "Currently Sold Out",
        },
        manifest,
      );
      assert.equal(customSettingsRes.ok, true, `${slug} custom settings must validate`);
      assert.equal(customSettingsRes.value?.containerWidth, "1320px");
      assert.equal(customSettingsRes.value?.sectionSpacing, "spacious");
      assert.equal(customSettingsRes.value?.cartHeading, "Your Selection");
      assert.equal(
        customSettingsRes.value?.checkoutAnnouncement,
        "Same-day dispatch before 2 PM",
      );
      assert.equal(customSettingsRes.value?.checkoutShowDeliveryNote, false);
      assert.equal(
        customSettingsRes.value?.maintenanceHeading,
        "Refreshing the shop",
      );
      assert.equal(
        customSettingsRes.value?.unavailableHeading,
        "Currently Sold Out",
      );

      assert.equal(
        validateOS2SectionGroup(defaults.headerGroup, manifest, "header").ok,
        true,
        `${slug} default header must validate`,
      );
      assert.equal(
        validateOS2SectionGroup(defaults.footerGroup, manifest, "footer").ok,
        true,
        `${slug} default footer must validate`,
      );

      // Footer social links accept valid URLs and strip unsafe schemes
      const footerType = slug === DEFAULT_TEMPLATE_ID ? "footer" : "footer-columns";
      const footerSocialRes = validateOS2SectionGroup(
        {
          order: ["footer-1"],
          sections: {
            "footer-1": {
              type: footerType,
              settings: {
                showSocials: true,
                socialInstagram: "https://instagram.com/riffstore",
                socialWhatsapp: "https://wa.me/2348000000000",
                socialTwitter: "javascript:alert(1)",
                socialFacebook: "https://facebook.com/riffstore",
                socialTiktok: "https://tiktok.com/@riffstore",
                socialLinkedin: "https://linkedin.com/company/riffstore",
              },
            },
          },
        },
        manifest,
        "footer",
      );
      assert.equal(footerSocialRes.ok, true);
      const savedFooter = footerSocialRes.value?.sections["footer-1"]?.settings;
      assert.equal(savedFooter?.socialInstagram, "https://instagram.com/riffstore");
      assert.equal(savedFooter?.socialWhatsapp, "https://wa.me/2348000000000");
      assert.equal(savedFooter?.socialTwitter, "");
      assert.equal(savedFooter?.socialFacebook, "https://facebook.com/riffstore");
      assert.equal(savedFooter?.socialTiktok, "https://tiktok.com/@riffstore");
      assert.equal(
        savedFooter?.socialLinkedin,
        "https://linkedin.com/company/riffstore",
      );
    }
  });

  it("registers default-template announcement-bar and gents rich-text / faq-accordion", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.ok(isOS2Manifest(defaultManifest));
    assert.ok(defaultManifest.os2Sections["announcement-bar"]);
    assert.equal(
      isSectionAllowedInTarget(
        defaultManifest.os2Sections["announcement-bar"],
        { scope: "header", pageKey: "home" },
        [],
        {},
      ),
      true,
    );
    const annRes = validateOS2SectionGroup(
      {
        order: ["announcement-1"],
        sections: {
          "announcement-1": {
            type: "announcement-bar",
            settings: {
              text: "Free nationwide shipping",
              linkHref: "/categories",
            },
          },
        },
      },
      defaultManifest,
      "header",
    );
    assert.equal(annRes.ok, true);

    const gentsManifest = getTemplateManifest("gents");
    assert.ok(isOS2Manifest(gentsManifest));
    assert.ok(gentsManifest.os2Sections["rich-text"]);
    assert.ok(gentsManifest.os2Sections["faq-accordion"]);
    const gentsPageRes = validateOS2PageTemplate(
      {
        order: ["rt-1", "faq-1"],
        sections: {
          "rt-1": buildDefaultSectionInstance(gentsManifest.os2Sections["rich-text"]),
          "faq-1": buildDefaultSectionInstance(gentsManifest.os2Sections["faq-accordion"]),
        },
      },
      gentsManifest,
    );
    assert.equal(gentsPageRes.ok, true);
  });

  it("validates default-template about-gallery composable image blocks and preserves legacy subSections", () => {
    const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    assert.ok(isOS2Manifest(defaultManifest));
    const blockRes = validateOS2PageTemplate(
      {
        order: ["about-gallery"],
        sections: {
          "about-gallery": {
            type: "about-gallery",
            settings: {},
            blocks: {
              "img-1": {
                type: "image",
                settings: {
                  imageUrl: "https://cdn.example.com/lookbook-1.jpg",
                  alt: "Studio Look 1",
                },
              },
            },
            blockOrder: ["img-1"],
            canvas: {
              subSections: {
                "about-gallery-0": {
                  overlayStyle: "scrim",
                  overlayOpacity: 40,
                },
              },
            },
          },
        },
      },
      defaultManifest,
    );
    assert.equal(blockRes.ok, true);
    const saved = blockRes.value?.sections["about-gallery"];
    assert.equal(
      saved?.blocks?.["img-1"]?.settings.imageUrl,
      "https://cdn.example.com/lookbook-1.jpg",
    );
    assert.equal(
      saved?.canvas?.subSections?.["about-gallery-0"]?.overlayStyle,
      "scrim",
    );
  });

  it("emits sectionSpacing and containerWidth tokens in buildStorefrontThemeTokens", () => {
    const manifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
    const compact = buildStorefrontThemeTokens({
      settingsData: { sectionSpacing: "compact", containerWidth: "1080px" },
      brandDefaults: manifest.brandDefaults,
    });
    const compactVars = compact.cssVars as Record<string, string>;
    assert.equal(compact.resolved.sectionSpacing, "compact");
    assert.equal(compactVars["--brand-section-py-mobile"], "1.25rem");
    assert.equal(compactVars["--brand-section-py-desktop"], "2.25rem");
    assert.equal(compactVars["--layout-frame-width"], "1080px");

    const spacious = buildStorefrontThemeTokens({
      settingsData: { sectionSpacing: "spacious", containerWidth: "1320px" },
      brandDefaults: manifest.brandDefaults,
    });
    const spaciousVars = spacious.cssVars as Record<string, string>;
    assert.equal(spacious.resolved.sectionSpacing, "spacious");
    assert.equal(spaciousVars["--brand-section-py-mobile"], "3rem");
    assert.equal(spaciousVars["--brand-section-py-desktop"], "5.5rem");
    assert.equal(spaciousVars["--layout-frame-width"], "1320px");
  });

  it("extracts storefront surface copy with safe defaults and overrides", () => {
    const defaults = extractStorefrontSurfaceCopy(undefined);
    assert.deepEqual(defaults, DEFAULT_STOREFRONT_SURFACE_COPY);

    const overridden = extractStorefrontSurfaceCopy({
      cartHeading: "Your Tote",
      checkoutAnnouncement: "Orders ship Monday",
      checkoutShowDeliveryNote: false,
      unavailableBody: "Sold out for the season.",
    });
    assert.equal(overridden.cartHeading, "Your Tote");
    assert.equal(overridden.checkoutAnnouncement, "Orders ship Monday");
    assert.equal(overridden.checkoutShowDeliveryNote, false);
    assert.equal(overridden.unavailableBody, "Sold out for the season.");
    assert.equal(
      overridden.cartEmptyTitle,
      DEFAULT_STOREFRONT_SURFACE_COPY.cartEmptyTitle,
    );
  });

  it("removes newsletter settings and editable nodes from gents footer-columns and strips legacy keys", () => {
    const gentsManifest = getTemplateManifest("gents");
    assert.ok(isOS2Manifest(gentsManifest));

    const footerSchema = gentsManifest.os2Sections["footer-columns"];
    assert.ok(footerSchema);
    assert.equal(
      footerSchema.settings.some(
        (s) => s.id === "showNewsletter" || s.id.startsWith("newsletter"),
      ),
      false,
      "footer-columns schema must not expose newsletter settings",
    );
    assert.equal(
      (footerSchema.editableNodes ?? []).some((n) =>
        n.id.includes("newsletter"),
      ),
      false,
      "footer-columns schema must not expose newsletter editable nodes",
    );

    const defaultFooterSettings =
      gentsManifest.defaultFooterGroup.sections["footer-1"]?.settings ?? {};
    for (const key of Object.keys(defaultFooterSettings)) {
      assert.equal(
        key === "showNewsletter" || key.startsWith("newsletter"),
        false,
        `default footer-1 settings must not include ${key}`,
      );
    }

    const legacyValidation = validateOS2SectionGroup(
      {
        order: ["footer-1"],
        sections: {
          "footer-1": {
            type: "footer-columns",
            settings: {
              showNewsletter: true,
              newsletterHeading: "Join the Journey",
              newsletterBody:
                "Subscribe to receive updates on new arrivals, exclusive releases, and editorial curations.",
              newsletterButtonLabel: "Subscribe",
              tagline: "Kept tagline",
              showContact: true,
            },
          },
        },
      },
      gentsManifest,
      "footer",
    );
    assert.equal(legacyValidation.ok, true);
    const savedSettings =
      legacyValidation.value?.sections["footer-1"]?.settings ?? {};
    assert.equal(savedSettings.tagline, "Kept tagline");
    assert.equal(savedSettings.showContact, true);
    assert.equal("showNewsletter" in savedSettings, false);
    assert.equal("newsletterHeading" in savedSettings, false);
    assert.equal("newsletterBody" in savedSettings, false);
    assert.equal("newsletterButtonLabel" in savedSettings, false);
  });
});

describe("msales1 template manifest & assets", () => {
  it("loads Open Sans via deriveGoogleFontsFromBrand and buildGoogleFontsHref", () => {
    const fonts = deriveGoogleFontsFromBrand(
      {
        headingFont: "'Open Sans', Inter, sans-serif",
        bodyFont: "'Open Sans', Inter, sans-serif",
      },
      ["Inter:wght@400;500;600"],
    );
    assert.ok(fonts.some((f) => f.includes("Open+Sans")));
    const href = buildGoogleFontsHref(fonts);
    assert.ok(
      href &&
        (href.includes("Open+Sans") || href.includes("Open%2BSans")),
    );
  });

  it("contains zero DJI branding and uses only local existing public images in defaults", () => {
    const manifest = getTemplateManifest("msales1");
    assert.ok(isOS2Manifest(manifest));
    const serialized = JSON.stringify(manifest);
    assert.equal(/\bdji\b/i.test(serialized), false, "msales1 manifest must not contain DJI copy");
    assert.equal(manifest.previewImage, "/templates/msales1.png");
    assert.equal(manifest.accessTier, "free");

    const imageKeys = new Set([
      "imageUrl",
      "compareImageUrl",
      "card1ImageUrl",
      "card2ImageUrl",
      "heroImage",
      "storyImage",
    ]);

    const walk = (node: unknown, pathLabel: string) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        node.forEach((item, idx) => walk(item, `${pathLabel}[${idx}]`));
        return;
      }
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (imageKeys.has(k) && typeof v === "string" && v.trim().length > 0) {
          assert.equal(
            v.startsWith("/"),
            true,
            `${pathLabel}.${k} should use a local public asset, got: ${v}`,
          );
          assert.equal(
            /^https?:\/\//i.test(v),
            false,
            `${pathLabel}.${k} should not use an external URL, got: ${v}`,
          );
        } else {
          walk(v, `${pathLabel}.${k}`);
        }
      }
    };

    walk(manifest.defaultPageTemplates, "defaultPageTemplates");
    walk(manifest.os2Sections, "os2Sections");
  });

  it("validates and persists editable image fields across hero-banner, editorial-duo, and main-about", () => {
    const manifest = getTemplateManifest("msales1");
    assert.ok(isOS2Manifest(manifest));

    const res = validateOS2PageTemplate(
      {
        order: ["hero-1", "duo-1", "about-1"],
        sections: {
          "hero-1": {
            type: "hero-banner",
            settings: {
              height: "tall",
            },
            blocks: {
              "s-1": {
                type: "slide",
                settings: {
                  eyebrow: "New",
                  titleStrong: "STUDIO",
                  titleLight: " ONE",
                  subtitle: "Built right.",
                  imageUrl: "https://cdn.example.com/msales-hero.jpg",
                },
              },
            },
            blockOrder: ["s-1"],
          },
          "duo-1": {
            type: "editorial-duo",
            settings: {
              card1ImageUrl: "https://cdn.example.com/msales-duo-1.jpg",
              card2ImageUrl: "https://cdn.example.com/msales-duo-2.jpg",
            },
          },
          "about-1": {
            type: "main-about",
            settings: {
              heroImage: "https://cdn.example.com/msales-about-hero.jpg",
              storyImage: "https://cdn.example.com/msales-about-story.jpg",
            },
          },
        },
      },
      manifest,
    );

    assert.equal(res.ok, true);
    assert.equal(
      res.value?.sections["hero-1"]?.blocks?.["s-1"]?.settings.imageUrl,
      "https://cdn.example.com/msales-hero.jpg",
    );
    assert.equal(
      res.value?.sections["duo-1"]?.settings.card1ImageUrl,
      "https://cdn.example.com/msales-duo-1.jpg",
    );
    assert.equal(
      res.value?.sections["duo-1"]?.settings.card2ImageUrl,
      "https://cdn.example.com/msales-duo-2.jpg",
    );
    assert.equal(
      res.value?.sections["about-1"]?.settings.heroImage,
      "https://cdn.example.com/msales-about-hero.jpg",
    );
    assert.equal(
      res.value?.sections["about-1"]?.settings.storyImage,
      "https://cdn.example.com/msales-about-story.jpg",
    );
  });
});

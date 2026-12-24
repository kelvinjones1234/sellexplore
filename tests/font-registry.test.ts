import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  STOREFRONT_FONTS,
  STOREFRONT_FONT_CATEGORIES,
  buildGoogleFontsHref,
  collectStorefrontFontValues,
  resolveFontCssFamily,
  resolveFontEntry,
} from "../src/templates/font-registry";
import { buildStorefrontThemeTokens } from "../src/templates/brand-tokens";
import { getTemplateManifest } from "../src/templates/manifests";
import {
  normalizeOS2SectionInstance,
  normalizeOS2SettingsData,
} from "../src/templates/os2-normalizer";
import { isOS2Manifest } from "../src/templates/template.types";
import { validateOS2SettingsData } from "../src/lib/validate-payload";

describe("Unified Storefront Font Registry", () => {
  it("contains curated fonts across all 4 categories with valid quoted cssFamily", () => {
    assert.ok(STOREFRONT_FONTS.length >= 28);
    const categories = new Set(STOREFRONT_FONTS.map((f) => f.category));
    for (const cat of STOREFRONT_FONT_CATEGORIES) {
      assert.ok(categories.has(cat.id), `Missing category ${cat.id}`);
    }
    for (const font of STOREFRONT_FONTS) {
      assert.ok(font.cssFamily.startsWith("'"), `Unquoted cssFamily for ${font.id}`);
      assert.ok(font.cssFamily.includes(font.fallback));
      assert.ok(font.googleFamilySpec.length > 0);
    }
  });

  it("resolves ids, labels, legacy stacks, and Google specs case-insensitively", () => {
    assert.equal(resolveFontEntry("fraunces")?.id, "fraunces");
    assert.equal(resolveFontEntry("Fraunces")?.id, "fraunces");
    assert.equal(
      resolveFontEntry("'Open Sans', Inter, sans-serif")?.id,
      "open-sans",
    );
    assert.equal(
      resolveFontEntry("Plus+Jakarta+Sans:ital,wght@0,500;0,700")?.id,
      "plus-jakarta-sans",
    );
    assert.equal(resolveFontEntry("system-ui, -apple-system, sans-serif"), null);
    assert.equal(
      resolveFontCssFamily("syne"),
      "'Syne', sans-serif",
    );
    assert.equal(
      resolveFontCssFamily("system-ui, -apple-system, sans-serif"),
      "system-ui, -apple-system, sans-serif",
    );
  });

  it("deduplicates Google Fonts href and drops non-Google system fonts", () => {
    const href = buildGoogleFontsHref([
      "Fraunces",
      "'Fraunces', serif",
      "syne",
      "system-ui, -apple-system, sans-serif",
      "var(--font-heading)",
    ]);
    assert.equal(
      href,
      "https://fonts.googleapis.com/css2?family=Fraunces:wght@400;500;600;700&family=Syne:wght@400;500;600;700&display=swap",
    );
    assert.equal(buildGoogleFontsHref(["system-ui, sans-serif", ""]), null);
  });

  it("collects global, section, block, and canvas.fontFamily overrides", () => {
    const collected = collectStorefrontFontValues({
      headingFont: "'Fraunces', serif",
      bodyFont: "'DM Sans', sans-serif",
      sections: [
        {
          settings: { fontFamily: "Syne", fontSize: 24 },
          canvas: {
            fontFamily: {
              "hero-1-headline": "'Cormorant Garamond', serif",
            },
          },
          blocks: {
            b1: { style: { fontFamily: "JetBrains Mono" } },
          },
        },
      ],
    });
    const href = buildGoogleFontsHref(collected);
    assert.ok(href?.includes("Fraunces"));
    assert.ok(href?.includes("DM+Sans"));
    assert.ok(href?.includes("Syne"));
    assert.ok(href?.includes("Cormorant+Garamond"));
    assert.ok(href?.includes("JetBrains+Mono"));
  });

  it("preserves newly added registry fonts through normalizer, validator, and brand tokens", () => {
    const manifest = getTemplateManifest("default-template");
    assert.ok(isOS2Manifest(manifest));

    const validated = validateOS2SettingsData(
      { headingFont: "'Fraunces', serif", bodyFont: "'Outfit', sans-serif" },
      manifest,
    );
    assert.equal(validated.ok, true);
    assert.equal(validated.value?.headingFont, "'Fraunces', serif");
    assert.equal(validated.value?.bodyFont, "'Outfit', sans-serif");

    const normalizedSettings = normalizeOS2SettingsData(validated.value, manifest);
    assert.equal(normalizedSettings.headingFont, "'Fraunces', serif");
    assert.equal(normalizedSettings.bodyFont, "'Outfit', sans-serif");

    const tokens = buildStorefrontThemeTokens({
      settingsData: normalizedSettings,
      brandDefaults: manifest.brandDefaults,
    });
    assert.equal(tokens.resolved.headingFont, "'Fraunces', serif");
    assert.equal(tokens.resolved.bodyFont, "'Outfit', sans-serif");

    const normalizedSection = normalizeOS2SectionInstance(
      {
        type: "hero-banner",
        settings: {},
        canvas: {
          fontFamily: {
            "hero-1-headline": "Syne",
          },
        },
      },
      manifest.os2Sections["hero-banner"],
    );
    assert.equal(
      normalizedSection.canvas?.fontFamily?.["hero-1-headline"],
      "'Syne', sans-serif",
    );
  });
});

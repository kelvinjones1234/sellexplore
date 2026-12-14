import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { PlatformSettings } from "@prisma/client";

import {
  clampAnnouncementIntervalSec,
  DEFAULT_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  fallbackPlatformSettings,
  MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  MAX_ANNOUNCEMENT_BAR_ITEMS,
  MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  normalizeAnnouncementBarItems,
  serializePlatformSettings,
} from "@/src/lib/platform-settings-shared";
import { announcementBarSettingsSchema } from "@/src/lib/validations/admin-settings";

describe("announcementBarSettingsSchema", () => {
  it("accepts valid multi-item configuration with relative and https links", () => {
    const parsed = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: 6,
      announcementBarItems: [
        {
          id: "ann-1",
          text: "Launch your free store",
          subtext: "Live in 5 minutes",
          href: "/signup",
          isActive: true,
        },
        {
          id: "ann-2",
          text: "Explore verified Nigerian brands",
          subtext: "",
          href: "https://riff.ng/explore",
          isActive: true,
        },
        {
          id: "ann-3",
          text: "Weekend promo coming soon",
          subtext: null,
          href: null,
          isActive: false,
        },
      ],
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.announcementBarItems.length, 3);
      assert.equal(parsed.data.announcementBarItems[1].subtext, null);
      assert.equal(parsed.data.announcementBarItems[2].href, null);
    }
  });

  it("allows an empty announcement items array", () => {
    const parsed = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: false,
      announcementBarIntervalSec: 5,
      announcementBarItems: [],
    });

    assert.equal(parsed.success, true);
  });

  it("rejects HTML tags in text and subtext", () => {
    const parsed = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: 5,
      announcementBarItems: [
        {
          id: "ann-xss",
          text: "<script>alert(1)</script>",
          subtext: "<b>Bold</b>",
          href: "/signup",
          isActive: true,
        },
      ],
    });

    assert.equal(parsed.success, false);
  });

  it("rejects unsafe links such as javascript:, http://, and //evil.com", () => {
    for (const badHref of [
      "javascript:alert(1)",
      "http://example.com",
      "//evil.com/phish",
      "data:text/html,hi",
    ]) {
      const parsed = announcementBarSettingsSchema.safeParse({
        announcementBarEnabled: true,
        announcementBarIntervalSec: 5,
        announcementBarItems: [
          {
            id: "ann-link",
            text: "Valid message",
            subtext: null,
            href: badHref,
            isActive: true,
          },
        ],
      });
      assert.equal(parsed.success, false, `Expected ${badHref} to be rejected`);
    }
  });

  it("enforces interval bounds and max item count", () => {
    const tooFast = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC - 1,
      announcementBarItems: [],
    });
    assert.equal(tooFast.success, false);

    const tooSlow = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC + 1,
      announcementBarItems: [],
    });
    assert.equal(tooSlow.success, false);

    const over60 = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: 120,
      announcementBarItems: [],
    });
    assert.equal(over60.success, true);

    const tooMany = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: 5,
      announcementBarItems: Array.from(
        { length: MAX_ANNOUNCEMENT_BAR_ITEMS + 1 },
        (_, idx) => ({
          id: `id-${idx}`,
          text: `Message ${idx}`,
          subtext: null,
          href: null,
          isActive: true,
        }),
      ),
    });
    assert.equal(tooMany.success, false);
  });

  it("rejects duplicate item IDs", () => {
    const parsed = announcementBarSettingsSchema.safeParse({
      announcementBarEnabled: true,
      announcementBarIntervalSec: 5,
      announcementBarItems: [
        {
          id: "dup-id",
          text: "First",
          subtext: null,
          href: null,
          isActive: true,
        },
        {
          id: "dup-id",
          text: "Second",
          subtext: null,
          href: null,
          isActive: true,
        },
      ],
    });

    assert.equal(parsed.success, false);
  });
});

describe("announcement bar normalizers and serializers", () => {
  it("falls back to default items for null, undefined, or non-array values", () => {
    for (const input of [null, undefined, "invalid", { a: 1 }]) {
      const result = normalizeAnnouncementBarItems(input);
      assert.equal(result.length, 1);
      assert.equal(result[0].text, "Launch your free store");
      assert.equal(result[0].href, "/signup");
    }
  });

  it("preserves explicit empty array", () => {
    assert.deepEqual(normalizeAnnouncementBarItems([]), []);
  });

  it("sanitizes unsafe hrefs, trims strings, truncates, and deduplicates IDs", () => {
    const result = normalizeAnnouncementBarItems([
      null,
      { id: "bad", text: "   " },
      {
        id: "same",
        text: `  ${"A".repeat(120)}  `,
        subtext: `  ${"B".repeat(80)}  `,
        href: "javascript:alert(1)",
        isActive: true,
      },
      {
        id: "same",
        text: "Second message",
        subtext: "",
        href: "https://riff.ng/explore",
        isActive: false,
      },
    ]);

    assert.equal(result.length, 2);
    assert.equal(result[0].id, "same");
    assert.equal(result[0].text.length, 90);
    assert.equal(result[0].subtext?.length, 60);
    assert.equal(result[0].href, null);
    assert.equal(result[1].id, "same-1");
    assert.equal(result[1].subtext, null);
    assert.equal(result[1].href, "https://riff.ng/explore");
    assert.equal(result[1].isActive, false);
  });

  it("clamps rotation interval cleanly", () => {
    assert.equal(
      clampAnnouncementIntervalSec("bad"),
      DEFAULT_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    );
    assert.equal(
      clampAnnouncementIntervalSec(1),
      MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    );
    assert.equal(
      clampAnnouncementIntervalSec(MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC + 100),
      MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    );
    assert.equal(clampAnnouncementIntervalSec(90), 90);
    assert.equal(clampAnnouncementIntervalSec(7.9), 7);
  });

  it("includes announcement bar fields in fallbackPlatformSettings and serializePlatformSettings", () => {
    const fallback = fallbackPlatformSettings();
    assert.equal(fallback.announcementBarEnabled, true);
    assert.equal(
      fallback.announcementBarIntervalSec,
      DEFAULT_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    );
    assert.equal(fallback.announcementBarItems.length, 1);

    const now = new Date("2026-12-14T10:00:00.000Z");
    const row = {
      id: "global",
      platformName: "Riff",
      supportEmail: null,
      supportWhatsapp: null,
      termsUrl: null,
      privacyUrl: null,
      announcementBarEnabled: false,
      announcementBarIntervalSec: MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC + 100,
      announcementBarItems: [
        {
          id: "promo",
          text: "Zero fees this weekend",
          subtext: "Limited offer",
          href: "/explore",
          isActive: true,
        },
      ],
      maintenanceMode: false,
      maintenanceMessage: null,
      allowNewSignups: true,
      enablePaystackCheckout: true,
      enableWhatsappCheckout: true,
      enableWholesaleCloning: true,
      platformFeeBps: 0,
      platformFeeCapKobo: 0,
      minPayoutKobo: 0,
      hideEmptyStores: false,
      minProductsForExplore: 1,
      inactiveStoreHideDays: 0,
      maxWholesaleMarkupPct: 1000,
      autoFlagReportThreshold: 5,
      reportNotificationEmail: null,
      reservedSlugs: [],
      bannedKeywords: [],
      createdAt: now,
      updatedAt: now,
      updatedById: null,
    } as unknown as PlatformSettings;

    const dto = serializePlatformSettings(row);
    assert.equal(dto.announcementBarEnabled, false);
    assert.equal(
      dto.announcementBarIntervalSec,
      MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    );
    assert.equal(dto.announcementBarItems.length, 1);
    assert.equal(dto.announcementBarItems[0].id, "promo");
  });
});

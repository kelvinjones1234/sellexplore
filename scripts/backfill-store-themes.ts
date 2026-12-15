import "dotenv/config";
import type { ConnectionOptions } from "tls";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  adaptLegacyV1FooterGroupToOS2,
  adaptLegacyV1HeaderGroupToOS2,
  adaptLegacyV1PageToOS2,
  isValidOS2Container,
} from "@/src/lib/os2-legacy-adapter";
import { getTemplateManifest } from "@/src/templates/manifests";
import {
  isOS2Manifest,
  type StandardPageKey,
} from "@/src/templates/template.types";

const OS2_SCHEMA_VERSION = 2;

const STANDARD_PAGES: {
  pageKey: StandardPageKey;
  route: string;
  title: string;
}[] = [
  { pageKey: "home", route: "/", title: "Home" },
  { pageKey: "about", route: "/about", title: "About Us" },
  { pageKey: "categories-index", route: "/categories", title: "Categories" },
  {
    pageKey: "category-detail",
    route: "/categories/[slug]",
    title: "Category Detail",
  },
  { pageKey: "product-detail", route: "/product/[id]", title: "Product Detail" },
];

const ROUTE_TO_PAGE_KEY: Record<string, string> = {
  "/": "home",
  "/about": "about",
  "/categories": "categories-index",
  "/categories/[slug]": "category-detail",
  "/product/[id]": "product-detail",
};

function resolvePageKey(route: string): string {
  if (route in ROUTE_TO_PAGE_KEY) {
    return ROUTE_TO_PAGE_KEY[route];
  }
  const clean = route.replace(/^\/+/, "").replace(/[^a-z0-9/_-]+/gi, "-");
  return `page:${clean || "home"}`;
}

function isNonEmptyRecord(value: unknown): boolean {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value as Record<string, unknown>).length > 0
  );
}

function isLocalDatabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

function resolveSslConfig(isLocalhost: boolean): false | ConnectionOptions {
  if (isLocalhost) return false;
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

function toJsonInput(value: unknown): Prisma.InputJsonValue {
  return (value ?? {}) as Prisma.InputJsonValue;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");

  const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DIRECT_URL or DATABASE_URL must be configured.");
  }

  const ssl = resolveSslConfig(isLocalDatabaseUrl(connectionString));
  const pool = new Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 10_000,
    ...(ssl ? { ssl } : {}),
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const configs = await prisma.storeConfiguration.findMany({
      include: {
        store: { select: { id: true, slug: true, store_name: true } },
        pages: true,
        versions: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });

    console.log(
      `[themes:backfill] Found ${configs.length} store configuration(s).${dryRun ? " (DRY RUN)" : ""}`,
    );

    let createdPublished = 0;
    let createdDrafts = 0;
    let skipped = 0;

    for (const config of configs) {
      const existingPublished = await prisma.storeTheme.findFirst({
        where: { storeId: config.storeId, status: "PUBLISHED" },
        select: { id: true },
      });

      if (existingPublished) {
        skipped += 1;
        continue;
      }

      const liveSlug = config.templateId || "default-template";
      const draftSlug = config.draftTemplateId || liveSlug;
      const liveManifest = getTemplateManifest(liveSlug);
      const draftManifest = getTemplateManifest(draftSlug);
      const liveIsV2 = isOS2Manifest(liveManifest);
      const draftIsV2 = isOS2Manifest(draftManifest);

      const hasDivergentDraft =
        draftSlug !== liveSlug ||
        isNonEmptyRecord(config.draftGlobalTemplate) ||
        (Array.isArray(config.draftNavigation) &&
          config.draftNavigation.length > 0) ||
        config.pages.some(
          (page) =>
            isNonEmptyRecord(page.draftLayout) &&
            JSON.stringify(page.draftLayout) !== JSON.stringify(page.layout),
        );

      if (dryRun) {
        console.log(
          `[dry-run] Would backfill store "${config.store.slug}" (${config.storeId}): live=${liveSlug} (v${liveIsV2 ? 2 : 1}), pages=${config.pages.length}, versions=${config.versions.length}${hasDivergentDraft ? `, +draft=${draftSlug} (v${draftIsV2 ? 2 : 1})` : ""}`,
        );
        createdPublished += 1;
        if (hasDivergentDraft) createdDrafts += 1;
        continue;
      }

      await prisma.$transaction(async (tx) => {
        const homePage = config.pages.find((p) => p.route === "/");
        const publishedTheme = await tx.storeTheme.create({
          data: {
            storeId: config.storeId,
            templateSlug: liveSlug,
            name: liveManifest.name,
            status: "PUBLISHED",
            engineVersion: liveIsV2 ? 2 : 1,
            schemaVersion: liveIsV2 ? OS2_SCHEMA_VERSION : config.schemaVersion,
            settingsData: toJsonInput(config.globalTemplate ?? {}),
            navigation: toJsonInput(
              Array.isArray(config.navigation) ? config.navigation : [],
            ),
            headerGroup: toJsonInput(
              liveIsV2
                ? adaptLegacyV1HeaderGroupToOS2(
                    null,
                    homePage?.layout,
                    liveManifest,
                  )
                : {},
            ),
            footerGroup: toJsonInput(
              liveIsV2
                ? adaptLegacyV1FooterGroupToOS2(
                    null,
                    homePage?.layout,
                    liveManifest,
                  )
                : {},
            ),
            publishedAt: config.updatedAt,
          },
          select: { id: true },
        });

        if (liveIsV2) {
          const standardRows = STANDARD_PAGES.map((std) => {
            const matched = config.pages.find((p) => p.route === std.route);
            return {
              storeThemeId: publishedTheme.id,
              pageKey: std.pageKey,
              route: std.route,
              title: matched?.name || std.title,
              isCustom: false,
              isPublished: true,
              templateJson: toJsonInput(
                adaptLegacyV1PageToOS2(
                  matched?.layout,
                  std.pageKey,
                  liveManifest,
                ),
              ),
              schemaVersion: OS2_SCHEMA_VERSION,
            };
          });
          const customRows = config.pages
            .filter((p) => p.route.startsWith("/pages/"))
            .map((p) => {
              const pk = resolvePageKey(p.route);
              return {
                storeThemeId: publishedTheme.id,
                pageKey: pk,
                route: p.route,
                title: p.name,
                isCustom: true,
                isPublished: true,
                templateJson: toJsonInput(
                  adaptLegacyV1PageToOS2(p.layout, pk, liveManifest),
                ),
                schemaVersion: OS2_SCHEMA_VERSION,
              };
            });
          await tx.storeThemePage.createMany({
            data: [...standardRows, ...customRows],
          });
        } else if (config.pages.length > 0) {
          await tx.storeThemePage.createMany({
            data: config.pages.map((p) => ({
              storeThemeId: publishedTheme.id,
              pageKey: resolvePageKey(p.route),
              route: p.route,
              title: p.name,
              isCustom: p.route.startsWith("/pages/"),
              isPublished: true,
              templateJson: toJsonInput(p.layout ?? {}),
              schemaVersion: p.schemaVersion,
            })),
          });
        }

        if (config.versions.length > 0) {
          await tx.storeThemeVersion.createMany({
            data: config.versions.map((v) => ({
              storeThemeId: publishedTheme.id,
              label: v.name,
              schemaVersion: v.schemaVersion,
              settingsData: toJsonInput(v.globalTemplate ?? {}),
              navigation: toJsonInput(
                Array.isArray(v.navigation) ? v.navigation : [],
              ),
              headerGroup: {},
              footerGroup: {},
              pages: toJsonInput(
                Array.isArray(v.pages)
                  ? v.pages.map((raw) => {
                      const entry = (raw && typeof raw === "object"
                        ? raw
                        : {}) as Record<string, unknown>;
                      const route =
                        typeof entry.route === "string" ? entry.route : "/";
                      return {
                        pageKey: resolvePageKey(route),
                        route,
                        title:
                          typeof entry.name === "string" ? entry.name : "Page",
                        isCustom: route.startsWith("/pages/"),
                        templateJson: entry.layout ?? {},
                      };
                    })
                  : [],
              ),
              createdAt: v.createdAt,
            })),
          });
        }

        createdPublished += 1;

        if (hasDivergentDraft) {
          const draftTheme = await tx.storeTheme.create({
            data: {
              storeId: config.storeId,
              templateSlug: draftSlug,
              name: `${draftManifest.name} (Draft)`,
              status: "DRAFT",
              engineVersion: draftIsV2 ? 2 : 1,
              schemaVersion: draftIsV2
                ? OS2_SCHEMA_VERSION
                : config.schemaVersion,
              settingsData: toJsonInput(
                isNonEmptyRecord(config.draftGlobalTemplate)
                  ? config.draftGlobalTemplate
                  : (config.globalTemplate ?? {}),
              ),
              navigation: toJsonInput(
                Array.isArray(config.draftNavigation) &&
                  config.draftNavigation.length > 0
                  ? config.draftNavigation
                  : Array.isArray(config.navigation)
                    ? config.navigation
                    : [],
              ),
              headerGroup: toJsonInput(
                draftIsV2
                  ? adaptLegacyV1HeaderGroupToOS2(
                      null,
                      homePage?.draftLayout ?? homePage?.layout,
                      draftManifest,
                    )
                  : {},
              ),
              footerGroup: toJsonInput(
                draftIsV2
                  ? adaptLegacyV1FooterGroupToOS2(
                      null,
                      homePage?.draftLayout ?? homePage?.layout,
                      draftManifest,
                    )
                  : {},
              ),
            },
            select: { id: true },
          });

          if (draftIsV2) {
            const standardRows = STANDARD_PAGES.map((std) => {
              const matched = config.pages.find((p) => p.route === std.route);
              const rawLayout = isNonEmptyRecord(matched?.draftLayout)
                ? matched?.draftLayout
                : matched?.layout;
              return {
                storeThemeId: draftTheme.id,
                pageKey: std.pageKey,
                route: std.route,
                title: matched?.name || std.title,
                isCustom: false,
                isPublished: true,
                templateJson: toJsonInput(
                  adaptLegacyV1PageToOS2(rawLayout, std.pageKey, draftManifest),
                ),
                schemaVersion: OS2_SCHEMA_VERSION,
              };
            });
            const customRows = config.pages
              .filter((p) => p.route.startsWith("/pages/"))
              .map((p) => {
                const pk = resolvePageKey(p.route);
                const rawLayout = isNonEmptyRecord(p.draftLayout)
                  ? p.draftLayout
                  : p.layout;
                return {
                  storeThemeId: draftTheme.id,
                  pageKey: pk,
                  route: p.route,
                  title: p.name,
                  isCustom: true,
                  isPublished: true,
                  templateJson: toJsonInput(
                    adaptLegacyV1PageToOS2(rawLayout, pk, draftManifest),
                  ),
                  schemaVersion: OS2_SCHEMA_VERSION,
                };
              });
            await tx.storeThemePage.createMany({
              data: [...standardRows, ...customRows],
            });
          } else if (config.pages.length > 0) {
            await tx.storeThemePage.createMany({
              data: config.pages.map((p) => ({
                storeThemeId: draftTheme.id,
                pageKey: resolvePageKey(p.route),
                route: p.route,
                title: p.name,
                isCustom: p.route.startsWith("/pages/"),
                isPublished: true,
                templateJson: toJsonInput(
                  isNonEmptyRecord(p.draftLayout)
                    ? p.draftLayout
                    : (p.layout ?? {}),
                ),
                schemaVersion: p.schemaVersion,
              })),
            });
          }

          createdDrafts += 1;
        }
      });
    }

    // Pass 2: Idempotently upgrade any existing v1 StoreTheme rows whose manifest is now OS 2.0
    const v1Themes = await prisma.storeTheme.findMany({
      where: { engineVersion: 1 },
      include: { pages: true },
    });
    const upgradableThemes = v1Themes.filter((t) =>
      isOS2Manifest(getTemplateManifest(t.templateSlug)),
    );

    let upgradedThemes = 0;
    for (const theme of upgradableThemes) {
      const manifest = getTemplateManifest(theme.templateSlug);
      if (!isOS2Manifest(manifest)) continue;

      if (dryRun) {
        console.log(
          `[dry-run] Would upgrade StoreTheme "${theme.id}" (${theme.templateSlug}, status=${theme.status}) from engineVersion=1 to engineVersion=2 (${theme.pages.length} existing page(s))`,
        );
        upgradedThemes += 1;
        continue;
      }

      const homePage = theme.pages.find(
        (p) => p.pageKey === "home" || p.route === "/",
      );
      const nextHeaderGroup = adaptLegacyV1HeaderGroupToOS2(
        theme.headerGroup,
        homePage?.templateJson,
        manifest,
      );
      const nextFooterGroup = adaptLegacyV1FooterGroupToOS2(
        theme.footerGroup,
        homePage?.templateJson,
        manifest,
      );

      await prisma.$transaction(async (tx) => {
        await tx.storeTheme.update({
          where: { id: theme.id },
          data: {
            engineVersion: 2,
            schemaVersion: OS2_SCHEMA_VERSION,
            name:
              theme.templateSlug === "default-template"
                ? manifest.name
                : theme.name,
            headerGroup: toJsonInput(nextHeaderGroup),
            footerGroup: toJsonInput(nextFooterGroup),
          },
        });

        for (const std of STANDARD_PAGES) {
          const existing =
            theme.pages.find((p) => p.pageKey === std.pageKey) ??
            theme.pages.find((p) => p.route === std.route);
          const adaptedJson = adaptLegacyV1PageToOS2(
            existing?.templateJson,
            std.pageKey,
            manifest,
          );

          await tx.storeThemePage.upsert({
            where: {
              storeThemeId_pageKey: {
                storeThemeId: theme.id,
                pageKey: std.pageKey,
              },
            },
            update: {
              route: std.route,
              title: existing?.title || std.title,
              templateJson: toJsonInput(adaptedJson),
              schemaVersion: OS2_SCHEMA_VERSION,
            },
            create: {
              storeThemeId: theme.id,
              pageKey: std.pageKey,
              route: std.route,
              title: existing?.title || std.title,
              isCustom: false,
              isPublished: true,
              templateJson: toJsonInput(adaptedJson),
              schemaVersion: OS2_SCHEMA_VERSION,
            },
          });
        }

        for (const custom of theme.pages.filter((p) => p.isCustom)) {
          if (!isValidOS2Container(custom.templateJson)) {
            await tx.storeThemePage.update({
              where: { id: custom.id },
              data: {
                templateJson: toJsonInput(
                  adaptLegacyV1PageToOS2(
                    custom.templateJson,
                    custom.pageKey,
                    manifest,
                  ),
                ),
                schemaVersion: OS2_SCHEMA_VERSION,
              },
            });
          }
        }
      });

      upgradedThemes += 1;
    }

    console.log(
      `[themes:backfill] Complete. Published created: ${createdPublished}, Drafts created: ${createdDrafts}, Already migrated/skipped: ${skipped}, Upgraded v1->OS2: ${upgradedThemes}.`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(
    "[themes:backfill] Error:",
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});

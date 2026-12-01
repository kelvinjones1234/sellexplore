// Client-safe constants, DTO types, and helpers for Explore curation & configuration.
// Must remain free of Prisma or Node.js runtime imports.

export const EXPLORE_CATEGORY_ICON_OPTIONS = [
  { value: "", label: "Auto (by slug)" },
  { value: "shopping-bag", label: "Shopping Bag" },
  { value: "star", label: "Star / Beauty" },
  { value: "package", label: "Package / Gadgets" },
  { value: "store", label: "Storefront / Food" },
  { value: "tag", label: "Tag / General" },
  { value: "sparkles", label: "Sparkles / Trending" },
  { value: "flame", label: "Flame / Hot" },
  { value: "zap", label: "Zap / Fast" },
  { value: "gift", label: "Gift / Curated" },
  { value: "globe", label: "Globe / Marketplace" },
] as const;

export const EXPLORE_BANNER_PLACEMENTS = [
  "TOP_BAR",
  "MID_PAGE",
  "CATEGORY_HEADER",
] as const;
export type ExploreBannerPlacementValue =
  (typeof EXPLORE_BANNER_PLACEMENTS)[number];

export const EXPLORE_SECTION_KEYS = [
  "hero",
  "top_banners",
  "featured_stores",
  "mid_banners",
  "editorial_department",
  "spotlight_products",
  "categories_grid",
  "seller_cta",
] as const;
export type ExploreSectionKey = (typeof EXPLORE_SECTION_KEYS)[number];

export interface ExploreSectionSetting {
  enabled: boolean;
  heading: string;
  subtitle?: string;
  limit?: number;
}

export const EXPLORE_SECTION_META: Record<
  ExploreSectionKey,
  {
    label: string;
    description: string;
    supportsLimit?: boolean;
    supportsSubtitle?: boolean;
  }
> = {
  hero: {
    label: "Hero Constellation & Search",
    description:
      "Product constellation strip, headline wordmark, search bar, and category pills.",
    supportsLimit: true,
  },
  top_banners: {
    label: "Top Announcement Banners",
    description: "Promotional banners assigned to the Top Bar placement.",
  },
  featured_stores: {
    label: "Featured Stores Rail",
    description: "Horizontal scrollable showcase of featured storefronts.",
    supportsLimit: true,
  },
  mid_banners: {
    label: "Mid-Page Campaign Banners",
    description: "Promotional banners assigned to the Mid-Page placement.",
  },
  editorial_department: {
    label: "Editorial Department Band",
    description:
      "Large lead department feature with up to 4 live product tiles beside it.",
    supportsSubtitle: true,
  },
  spotlight_products: {
    label: "Spotlight Products Grid",
    description: "Featured 4-column product discovery grid.",
    supportsLimit: true,
  },
  categories_grid: {
    label: "Explore by Category Grid",
    description: "Visual department cards linking to category storefronts.",
  },
  seller_cta: {
    label: "Seller Callout CTA Band",
    description: "Bottom conversion band inviting merchants to open a store.",
  },
};

export interface ExploreConfigDTO {
  id: string;
  heroBadge: string | null;
  heroHeadline: string;
  heroSubheadline: string | null;
  heroSearchPlaceholder: string;
  heroPrimaryCtaLabel: string | null;
  heroPrimaryCtaUrl: string | null;
  heroSecondaryCtaLabel: string | null;
  heroSecondaryCtaUrl: string | null;
  heroMediaUrl: string | null;
  editorialCategorySlug: string | null;
  editorialSubtitle: string;
  sellerCtaTitle: string;
  sellerCtaSubtitle: string;
  sellerCtaPrimaryLabel: string;
  sellerCtaPrimaryUrl: string;
  sellerCtaSecondaryLabel: string;
  sellerCtaSecondaryUrl: string;
  sectionOrder: ExploreSectionKey[];
  sections: Record<ExploreSectionKey, ExploreSectionSetting>;
  maxHeroProducts: number;
  maxFeaturedStores: number;
  maxSpotlightProducts: number;
  autoBackfillStores: boolean;
  autoBackfillProducts: boolean;
  hideEmptySections: boolean;
  seoTitle: string;
  seoDescription: string;
  seoOgImageUrl: string | null;
  updatedAt: string | null;
}

export const DEFAULT_EXPLORE_SECTIONS: Record<
  ExploreSectionKey,
  ExploreSectionSetting
> = {
  hero: { enabled: true, heading: "sellexplore", limit: 5 },
  top_banners: { enabled: true, heading: "Announcements" },
  featured_stores: { enabled: true, heading: "Featured stores", limit: 8 },
  mid_banners: { enabled: true, heading: "Featured campaigns" },
  editorial_department: {
    enabled: true,
    heading: "Editorial spotlight",
    subtitle: "Independent Nigerian brands",
  },
  spotlight_products: { enabled: true, heading: "Popular right now", limit: 8 },
  categories_grid: { enabled: true, heading: "Explore by category" },
  seller_cta: {
    enabled: true,
    heading: "Bring your products to SellExplore",
  },
};

export const DEFAULT_EXPLORE_CONFIG: ExploreConfigDTO = {
  id: "default",
  heroBadge: null,
  heroHeadline: "sellexplore",
  heroSubheadline: null,
  heroSearchPlaceholder: "What are you shopping for today?",
  heroPrimaryCtaLabel: null,
  heroPrimaryCtaUrl: null,
  heroSecondaryCtaLabel: null,
  heroSecondaryCtaUrl: null,
  heroMediaUrl: null,
  editorialCategorySlug: null,
  editorialSubtitle: "Independent Nigerian brands",
  sellerCtaTitle: "Bring your products to SellExplore",
  sellerCtaSubtitle:
    "Launch a clean storefront in minutes, accept direct online payments, and get discovered by shoppers nationwide.",
  sellerCtaPrimaryLabel: "Start selling free",
  sellerCtaPrimaryUrl: "/signup",
  sellerCtaSecondaryLabel: "Sign in",
  sellerCtaSecondaryUrl: "/signin",
  sectionOrder: [...EXPLORE_SECTION_KEYS],
  sections: {
    hero: { ...DEFAULT_EXPLORE_SECTIONS.hero },
    top_banners: { ...DEFAULT_EXPLORE_SECTIONS.top_banners },
    featured_stores: { ...DEFAULT_EXPLORE_SECTIONS.featured_stores },
    mid_banners: { ...DEFAULT_EXPLORE_SECTIONS.mid_banners },
    editorial_department: { ...DEFAULT_EXPLORE_SECTIONS.editorial_department },
    spotlight_products: { ...DEFAULT_EXPLORE_SECTIONS.spotlight_products },
    categories_grid: { ...DEFAULT_EXPLORE_SECTIONS.categories_grid },
    seller_cta: { ...DEFAULT_EXPLORE_SECTIONS.seller_cta },
  },
  maxHeroProducts: 5,
  maxFeaturedStores: 8,
  maxSpotlightProducts: 8,
  autoBackfillStores: true,
  autoBackfillProducts: true,
  hideEmptySections: false,
  seoTitle: "Explore Marketplace | SellExplore",
  seoDescription:
    "Discover independent Nigerian brands, curated stores, and trending products on SellExplore.",
  seoOgImageUrl: null,
  updatedAt: null,
};

function clampLimit(raw: unknown, fallback: number, max = 24): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(num)));
}

function asNonEmptyString(raw: unknown, fallback: string): string {
  return typeof raw === "string" && raw.trim().length > 0
    ? raw.trim()
    : fallback;
}

function asNullableString(raw: unknown, fallback: string | null): string | null {
  if (raw === null) return null;
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeExploreConfig(
  raw?: Record<string, unknown> | null,
): ExploreConfigDTO {
  if (!raw) {
    return {
      ...DEFAULT_EXPLORE_CONFIG,
      sectionOrder: [...EXPLORE_SECTION_KEYS],
      sections: {
        hero: { ...DEFAULT_EXPLORE_SECTIONS.hero },
        top_banners: { ...DEFAULT_EXPLORE_SECTIONS.top_banners },
        featured_stores: { ...DEFAULT_EXPLORE_SECTIONS.featured_stores },
        mid_banners: { ...DEFAULT_EXPLORE_SECTIONS.mid_banners },
        editorial_department: { ...DEFAULT_EXPLORE_SECTIONS.editorial_department },
        spotlight_products: { ...DEFAULT_EXPLORE_SECTIONS.spotlight_products },
        categories_grid: { ...DEFAULT_EXPLORE_SECTIONS.categories_grid },
        seller_cta: { ...DEFAULT_EXPLORE_SECTIONS.seller_cta },
      },
    };
  }

  const validKeySet = new Set<string>(EXPLORE_SECTION_KEYS);
  const rawOrder = Array.isArray(raw.sectionOrder) ? raw.sectionOrder : [];
  const sectionOrder: ExploreSectionKey[] = [];
  for (const key of rawOrder) {
    if (
      typeof key === "string" &&
      validKeySet.has(key) &&
      !sectionOrder.includes(key as ExploreSectionKey)
    ) {
      sectionOrder.push(key as ExploreSectionKey);
    }
  }
  for (const key of EXPLORE_SECTION_KEYS) {
    if (!sectionOrder.includes(key)) {
      sectionOrder.push(key);
    }
  }

  const rawSections =
    raw.sections && typeof raw.sections === "object" && !Array.isArray(raw.sections)
      ? (raw.sections as Record<string, unknown>)
      : {};

  const sections = {} as Record<ExploreSectionKey, ExploreSectionSetting>;
  for (const key of EXPLORE_SECTION_KEYS) {
    const def = DEFAULT_EXPLORE_SECTIONS[key];
    const entryRaw = rawSections[key];
    const entry =
      entryRaw && typeof entryRaw === "object" && !Array.isArray(entryRaw)
        ? (entryRaw as Record<string, unknown>)
        : {};
    sections[key] = {
      enabled:
        typeof entry.enabled === "boolean" ? entry.enabled : def.enabled,
      heading: asNonEmptyString(entry.heading, def.heading),
      ...(def.subtitle !== undefined || typeof entry.subtitle === "string"
        ? {
            subtitle:
              typeof entry.subtitle === "string" && entry.subtitle.trim()
                ? entry.subtitle.trim()
                : def.subtitle,
          }
        : {}),
      ...(def.limit !== undefined
        ? {
            limit: clampLimit(entry.limit, def.limit),
          }
        : {}),
    };
  }

  const maxHeroProducts = clampLimit(
    raw.maxHeroProducts,
    sections.hero.limit ?? DEFAULT_EXPLORE_CONFIG.maxHeroProducts,
    12,
  );
  const maxFeaturedStores = clampLimit(
    raw.maxFeaturedStores,
    sections.featured_stores.limit ?? DEFAULT_EXPLORE_CONFIG.maxFeaturedStores,
    24,
  );
  const maxSpotlightProducts = clampLimit(
    raw.maxSpotlightProducts,
    sections.spotlight_products.limit ??
      DEFAULT_EXPLORE_CONFIG.maxSpotlightProducts,
    24,
  );

  const updatedAtRaw = raw.updatedAt;
  const updatedAt =
    updatedAtRaw instanceof Date
      ? updatedAtRaw.toISOString()
      : typeof updatedAtRaw === "string"
        ? updatedAtRaw
        : null;

  return {
    id: "default",
    heroBadge: asNullableString(raw.heroBadge, null),
    heroHeadline: asNonEmptyString(
      raw.heroHeadline,
      DEFAULT_EXPLORE_CONFIG.heroHeadline,
    ),
    heroSubheadline: asNullableString(raw.heroSubheadline, null),
    heroSearchPlaceholder: asNonEmptyString(
      raw.heroSearchPlaceholder,
      DEFAULT_EXPLORE_CONFIG.heroSearchPlaceholder,
    ),
    heroPrimaryCtaLabel: asNullableString(raw.heroPrimaryCtaLabel, null),
    heroPrimaryCtaUrl: asNullableString(raw.heroPrimaryCtaUrl, null),
    heroSecondaryCtaLabel: asNullableString(raw.heroSecondaryCtaLabel, null),
    heroSecondaryCtaUrl: asNullableString(raw.heroSecondaryCtaUrl, null),
    heroMediaUrl: asNullableString(raw.heroMediaUrl, null),
    editorialCategorySlug: asNullableString(raw.editorialCategorySlug, null),
    editorialSubtitle: asNonEmptyString(
      raw.editorialSubtitle,
      DEFAULT_EXPLORE_CONFIG.editorialSubtitle,
    ),
    sellerCtaTitle: asNonEmptyString(
      raw.sellerCtaTitle,
      DEFAULT_EXPLORE_CONFIG.sellerCtaTitle,
    ),
    sellerCtaSubtitle: asNonEmptyString(
      raw.sellerCtaSubtitle,
      DEFAULT_EXPLORE_CONFIG.sellerCtaSubtitle,
    ),
    sellerCtaPrimaryLabel: asNonEmptyString(
      raw.sellerCtaPrimaryLabel,
      DEFAULT_EXPLORE_CONFIG.sellerCtaPrimaryLabel,
    ),
    sellerCtaPrimaryUrl: asNonEmptyString(
      raw.sellerCtaPrimaryUrl,
      DEFAULT_EXPLORE_CONFIG.sellerCtaPrimaryUrl,
    ),
    sellerCtaSecondaryLabel: asNonEmptyString(
      raw.sellerCtaSecondaryLabel,
      DEFAULT_EXPLORE_CONFIG.sellerCtaSecondaryLabel,
    ),
    sellerCtaSecondaryUrl: asNonEmptyString(
      raw.sellerCtaSecondaryUrl,
      DEFAULT_EXPLORE_CONFIG.sellerCtaSecondaryUrl,
    ),
    sectionOrder,
    sections,
    maxHeroProducts,
    maxFeaturedStores,
    maxSpotlightProducts,
    autoBackfillStores:
      typeof raw.autoBackfillStores === "boolean"
        ? raw.autoBackfillStores
        : DEFAULT_EXPLORE_CONFIG.autoBackfillStores,
    autoBackfillProducts:
      typeof raw.autoBackfillProducts === "boolean"
        ? raw.autoBackfillProducts
        : DEFAULT_EXPLORE_CONFIG.autoBackfillProducts,
    hideEmptySections:
      typeof raw.hideEmptySections === "boolean"
        ? raw.hideEmptySections
        : DEFAULT_EXPLORE_CONFIG.hideEmptySections,
    seoTitle: asNonEmptyString(raw.seoTitle, DEFAULT_EXPLORE_CONFIG.seoTitle),
    seoDescription: asNonEmptyString(
      raw.seoDescription,
      DEFAULT_EXPLORE_CONFIG.seoDescription,
    ),
    seoOgImageUrl: asNullableString(raw.seoOgImageUrl, null),
    updatedAt,
  };
}

export interface AdminExploreCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  productsCount: number;
  createdAt: string;
  updatedAt: string;
}

export type BannerScheduleStatus = "live" | "scheduled" | "expired" | "inactive";

export interface AdminExploreBannerDTO {
  id: string;
  media_type: string;
  file_url: string;
  caption: string;
  subcaption: string | null;
  ctaLabel: string | null;
  link: string | null;
  placement: ExploreBannerPlacementValue;
  order: number;
  is_active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  scheduleStatus: BannerScheduleStatus;
  caption_color: string | null;
  subcaption_color: string | null;
  button_color: string | null;
  text_color: string | null;
  createdAt: string;
  updatedAt: string;
}

export function computeBannerScheduleStatus(
  banner: {
    is_active: boolean;
    startsAt: Date | string | null;
    endsAt: Date | string | null;
  },
  nowMs: number,
): BannerScheduleStatus {
  if (!banner.is_active) return "inactive";
  const startsMs = banner.startsAt
    ? new Date(banner.startsAt).getTime()
    : null;
  const endsMs = banner.endsAt ? new Date(banner.endsAt).getTime() : null;

  if (startsMs !== null && !Number.isNaN(startsMs) && startsMs > nowMs) {
    return "scheduled";
  }
  if (endsMs !== null && !Number.isNaN(endsMs) && endsMs <= nowMs) {
    return "expired";
  }
  return "live";
}

export function formatBannerPlacementLabel(
  placement: ExploreBannerPlacementValue,
): string {
  switch (placement) {
    case "TOP_BAR":
      return "Top Bar";
    case "CATEGORY_HEADER":
      return "Category Header";
    default:
      return "Mid-Page";
  }
}

export interface AdminSpotlightProductDTO {
  id: string;
  name: string;
  slug: string;
  thumbnail: string | null;
  price: string;
  featuredOrder: number | null;
  featuredUntil: string | null;
  isExpired: boolean;
  store: {
    id: string;
    storeName: string;
    slug: string;
    suspendedAt: string | null;
  };
  exploreCategory: {
    id: string;
    name: string;
  } | null;
}

export interface AdminSpotlightStoreDTO {
  id: string;
  storeName: string;
  slug: string;
  logo: string | null;
  nicheName: string;
  productsCount: number;
  featuredOrder: number | null;
  featuredUntil: string | null;
  isExpired: boolean;
  maintenanceMode: boolean;
  suspendedAt: string | null;
}

export interface AdminEligibleSpotlightCandidate {
  id: string;
  label: string;
  secondary: string;
}

export interface AdminSpotlightData {
  products: AdminSpotlightProductDTO[];
  stores: AdminSpotlightStoreDTO[];
  eligibleProducts: AdminEligibleSpotlightCandidate[];
  eligibleStores: AdminEligibleSpotlightCandidate[];
}

export function normalizeExploreCategorySlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function isValidExploreCategorySlug(slug: string): boolean {
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
    slug.length >= 2 &&
    slug.length <= 64
  );
}

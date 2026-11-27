// Client-safe constants, DTO types, and slug validators for Explore curation.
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

export interface AdminExploreCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  productsCount: number;
  createdAt: string;
  updatedAt: string;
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

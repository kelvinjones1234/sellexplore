// src/lib/slugs.ts
// Centralized, deterministic, isomorphic slugification & reserved-slug protection.
// Kept free of Node-only imports so both client components (e.g. onboarding)
// and server actions / route handlers can share the exact same rules.

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // System / Next.js / app routes
  "api",
  "admin",
  "login",
  "signin",
  "signup",
  "logout",
  "register",
  "auth",
  "password-recovery",
  "onboarding",
  "dashboard",
  "seller",
  "explore",
  "wholesale",
  "clone",
  "discover",
  "marketplace",
  "stores",
  "categories",
  "category",
  "products",
  "product",
  "p",
  "s",
  "c",
  "checkout",
  "cart",
  "pay",
  "invoice",
  "invoices",
  "order",
  "orders",
  "account",
  "profile",
  "settings",
  "search",
  "sitemap",
  "sitemap.xml",
  "robots",
  "robots.txt",
  "favicon.ico",
  "opengraph-image",
  "twitter-image",
  "llms.txt",
  "manifest.webmanifest",
  "icon.svg",
  "_next",
  "static",
  "public",
  "assets",
  "images",
  "media",
  "webhooks",
  "jobs",
  "health",
  "status",
  "pricing",
  "about",
  "contact",
  "help",
  "support",
  "terms",
  "privacy",
  "legal",
  "blog",
  "docs",
  "new",
  "edit",
  "delete",
  "create",
  "preview",
  "maintenance",
  "collections",
  // Infrastructure / DNS / brand subdomains
  "www",
  "app",
  "mail",
  "smtp",
  "imap",
  "pop",
  "ftp",
  "cdn",
  "ns1",
  "ns2",
  "dns",
  "mx",
  "dev",
  "staging",
  "stage",
  "test",
  "beta",
  "demo",
  "sandbox",
  "shop",
  "store",
  "billing",
  "payments",
  "paystack",
  "bachs",
  "whatsapp",
  "riff",
  "riffcommerce",
  "root",
  "null",
  "undefined",
]);

export function isReservedSlug(
  slug: string,
  extraReservedSlugs?: readonly string[],
): boolean {
  const normalized = slug.trim().toLowerCase();
  if (RESERVED_SLUGS.has(normalized)) return true;
  if (!extraReservedSlugs || extraReservedSlugs.length === 0) return false;
  return extraReservedSlugs.some((s) => s.trim().toLowerCase() === normalized);
}

export interface SlugifyOptions {
  maxLength?: number;
  fallback?: string;
}

/**
 * Truncates `slug` to at most `maxLength` characters without cutting mid-word
 * whenever a word boundary exists past 25% of `maxLength`.
 */
export function truncateSlugAtWordBoundary(
  slug: string,
  maxLength: number,
): string {
  const trimmed = slug.replace(/^-+|-+$/g, "");
  if (maxLength <= 0) return "";
  if (trimmed.length <= maxLength) return trimmed;

  const sliced = trimmed.slice(0, maxLength);
  const nextChar = trimmed.charAt(maxLength);

  // If we landed exactly on a hyphen boundary, just strip trailing hyphens.
  if (nextChar === "-" || sliced.endsWith("-")) {
    return sliced.replace(/-+$/g, "");
  }

  const lastHyphen = sliced.lastIndexOf("-");
  const minBoundary = Math.floor(maxLength * 0.25);
  if (lastHyphen > minBoundary) {
    return sliced.slice(0, lastHyphen).replace(/-+$/g, "");
  }

  return sliced.replace(/-+$/g, "");
}

/**
 * Deterministic ASCII-normalized, lowercase, hyphen-separated slugifier.
 * - Normalizes diacritics ("Café" -> "cafe")
 * - Replaces `&` with `and` ("Bath & Body" -> "bath-and-body")
 * - Strips apostrophes without breaking words ("Men's" -> "mens")
 * - Strips emojis, punctuation, and special characters
 * - Collapses consecutive hyphens and strips leading/trailing hyphens
 * - Caps length cleanly at word boundaries
 */
export function slugify(input: string, options: SlugifyOptions = {}): string {
  const { maxLength = 68, fallback = "item" } = options;

  const normalized = (input ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’‘`´]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!normalized) return fallback;

  const capped = truncateSlugAtWordBoundary(normalized, maxLength);
  return capped || fallback;
}

export function slugifyProduct(name: string, maxLength = 65): string {
  const base = slugify(name, { maxLength, fallback: "product" });
  if (!isReservedSlug(base)) return base;

  const suffix = "-item";
  const prefix = truncateSlugAtWordBoundary(
    base,
    Math.max(1, maxLength - suffix.length),
  );
  return `${prefix || "product"}${suffix}`;
}

export function slugifyCategory(name: string, maxLength = 60): string {
  const base = slugify(name, { maxLength, fallback: "category" });
  if (!isReservedSlug(base)) return base;

  const suffix = "-category";
  const prefix = truncateSlugAtWordBoundary(
    base,
    Math.max(1, maxLength - suffix.length),
  );
  return `${prefix || "category"}${suffix}`;
}

const DNS_SUBDOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

export function validateStoreSlug(
  raw: string,
  extraReservedSlugs?: readonly string[],
): { valid: true; slug: string } | { valid: false; error: string } {
  const slug = slugify(raw, { maxLength: 63, fallback: "" });

  if (!slug || slug.length < 3) {
    return {
      valid: false,
      error:
        "Store URL slug must be at least 3 characters (letters, numbers, or hyphens).",
    };
  }

  if (slug.length > 63 || !DNS_SUBDOMAIN_LABEL_RE.test(slug)) {
    return {
      valid: false,
      error:
        "Store URL slug may only contain lowercase letters, numbers, and single hyphens between characters.",
    };
  }

  if (isReservedSlug(slug, extraReservedSlugs)) {
    return {
      valid: false,
      error: `"${slug}" is a reserved system name. Please choose a different store name.`,
    };
  }

  return { valid: true, slug };
}

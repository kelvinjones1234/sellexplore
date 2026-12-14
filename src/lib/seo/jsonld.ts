// src/lib/seo/jsonld.ts
//
// Pure, XSS-safe JSON-LD schema.org builders for Riff Commerce.
// Never emits properties that are not visibly rendered on the page.

import {
  canonicalUrl,
  DEFAULT_COUNTRY_CODE,
  DEFAULT_CURRENCY,
  DEFAULT_SUPPORT_EMAIL,
  LEGAL_NAME,
  productCanonicalUrl,
  SITE_LOGO_URL,
  SITE_NAME,
  SITE_URL,
  storeCanonicalUrl,
} from "./config";

export type JsonLdObject = Record<string, unknown>;
export type JsonLdInput = JsonLdObject;

export type NumericLike =
  | number
  | string
  | { toNumber(): number }
  | { toString(): string }
  | null
  | undefined;

export interface OrganizationJsonLdOptions {
  name?: string;
  alternateName?: string;
  url?: string;
  logo?: string;
  sameAs?: readonly string[];
  contactEmail?: string;
  contactTelephone?: string;
  areaServed?: string;
}

export interface WebSiteJsonLdOptions {
  name?: string;
  alternateName?: string;
  url?: string;
  searchPath?: string;
}

export interface StoreJsonLdInput {
  slug: string;
  name: string;
  url?: string | null;
  description?: string | null;
  image?: string | readonly string[] | null;
  logo?: string | null;
  /**
   * Store telephone number. Only emitted in JSON-LD when `isTelephonePublic`
   * is explicitly `true` (fail-closed privacy guard).
   */
  telephone?: string | null;
  isTelephonePublic?: boolean;
  address?: string | null;
  location?: string | null;
  areaServed?: string | readonly string[] | null;
  countryCode?: string | null;
  sameAs?: readonly string[] | null;
}

export interface ProductVariantJsonLdInput {
  id?: string | null;
  name: string;
  sku?: string | null;
  price?: NumericLike;
  availability?: boolean;
  quantity?: number | null;
  image?: string | null;
  url?: string | null;
}

export interface ProductJsonLdProductInput {
  id?: string | null;
  slug: string;
  name: string;
  description?: string | null;
  price: NumericLike;
  discountPrice?: NumericLike;
  availability?: boolean;
  quantity?: number | null;
  images?: readonly string[] | null;
  categoryName?: string | null;
  sku?: string | null;
  url?: string | null;
}

export interface ProductJsonLdStoreInput {
  slug: string;
  name: string;
  url?: string | null;
}

export interface BuildProductJsonLdInput {
  store: ProductJsonLdStoreInput;
  product: ProductJsonLdProductInput;
  variants?: readonly ProductVariantJsonLdInput[] | null;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

const SCHEMA_CONTEXT = "https://schema.org";
const SCHEMA_IN_STOCK = "https://schema.org/InStock";
const SCHEMA_OUT_OF_STOCK = "https://schema.org/OutOfStock";

/**
 * Serializes a JSON-LD object or array into a string safe for direct embedding
 * inside `<script type="application/ld+json">`. Escapes `<` as `\u003c` (plus
 * JS line separators `\u2028` and `\u2029`) so untrusted vendor strings cannot
 * break out of the script tag (`</script>` / `<!--` XSS prevention).
 */
export function serializeJsonLd(
  data: JsonLdInput | readonly JsonLdInput[],
): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function cleanText(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanUrlList(
  urls: string | readonly string[] | null | undefined,
): string[] {
  if (!urls) return [];
  const items = typeof urls === "string" ? [urls] : urls;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const trimmed = cleanText(item);
    if (!trimmed) continue;
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function parseNumeric(value: NumericLike): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof value === "object") {
    if ("toNumber" in value && typeof value.toNumber === "function") {
      const n = value.toNumber();
      return Number.isFinite(n) ? n : null;
    }
    const parsed = Number.parseFloat(String(value));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Resolves the authoritative NGN offer price matching checkout math
 * (`src/lib/checkout/cart-engine.ts#resolveCheckoutUnitPrice`):
 * - Positive finite variant price takes precedence when present.
 * - Otherwise uses `discountPrice` when positive and strictly below `price`.
 * - Otherwise falls back to `price`.
 */
function resolveAuthoritativePrice(
  product: Pick<ProductJsonLdProductInput, "price" | "discountPrice">,
  variantPrice?: NumericLike,
): string | undefined {
  const variantNum = parseNumeric(variantPrice);
  if (variantNum !== null && variantNum > 0) {
    return variantNum.toFixed(2);
  }

  const baseNum = parseNumeric(product.price);
  if (baseNum === null || baseNum < 0) return undefined;

  const discountNum = parseNumeric(product.discountPrice);
  if (discountNum !== null && discountNum > 0 && discountNum < baseNum) {
    return discountNum.toFixed(2);
  }

  return baseNum.toFixed(2);
}

function resolveAvailabilityUrl(
  availability?: boolean,
  quantity?: number | null,
): typeof SCHEMA_IN_STOCK | typeof SCHEMA_OUT_OF_STOCK {
  if (availability === false) {
    return SCHEMA_OUT_OF_STOCK;
  }
  if (typeof quantity === "number" && quantity <= 0) {
    return SCHEMA_OUT_OF_STOCK;
  }
  return SCHEMA_IN_STOCK;
}

function parseConfiguredSameAs(): string[] {
  const raw = process.env.NEXT_PUBLIC_SOCIAL_LINKS;
  if (!raw) return [];
  return cleanUrlList(raw.split(","));
}

function buildDefaultLogoImageObject(): JsonLdObject {
  return {
    "@type": "ImageObject",
    url: SITE_LOGO_URL,
    contentUrl: SITE_LOGO_URL,
    width: 800,
    height: 800,
    caption: `${LEGAL_NAME} Logo`,
  };
}

export function buildOrganizationJsonLd(
  options: OrganizationJsonLdOptions = {},
): JsonLdObject {
  const url = canonicalUrl("/", options.url ?? SITE_URL);
  const explicitLogo = cleanText(options.logo);
  const logo: string | JsonLdObject =
    explicitLogo ?? buildDefaultLogoImageObject();
  const sameAs =
    options.sameAs !== undefined
      ? cleanUrlList(options.sameAs)
      : parseConfiguredSameAs();
  const contactEmail =
    cleanText(options.contactEmail) ??
    cleanText(process.env.NEXT_PUBLIC_SUPPORT_EMAIL) ??
    DEFAULT_SUPPORT_EMAIL;
  const contactTelephone = cleanText(options.contactTelephone);

  const contactPoint: JsonLdObject = {
    "@type": "ContactPoint",
    contactType: "customer support",
    email: contactEmail,
    areaServed: cleanText(options.areaServed) ?? DEFAULT_COUNTRY_CODE,
    availableLanguage: ["English"],
  };
  if (contactTelephone) {
    contactPoint.telephone = contactTelephone;
  }

  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Organization",
    name: cleanText(options.name) ?? LEGAL_NAME,
    alternateName: cleanText(options.alternateName) ?? SITE_NAME,
    url,
    logo,
    image: explicitLogo ?? SITE_LOGO_URL,
    sameAs,
    contactPoint,
  };
}

export function buildWebSiteJsonLd(
  options: WebSiteJsonLdOptions = {},
): JsonLdObject {
  const baseUrl = (options.url ?? SITE_URL).replace(/\/+$/, "");
  const searchPath = options.searchPath ?? "/explore?q={search_term_string}";
  const urlTemplate = searchPath.startsWith("http")
    ? searchPath
    : `${baseUrl}${searchPath.startsWith("/") ? searchPath : `/${searchPath}`}`;
  const siteUrl = canonicalUrl("/", baseUrl);
  const name = cleanText(options.name) ?? LEGAL_NAME;

  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "WebSite",
    name,
    alternateName: cleanText(options.alternateName) ?? SITE_NAME,
    url: siteUrl,
    publisher: {
      "@type": "Organization",
      name,
      url: siteUrl,
      logo: buildDefaultLogoImageObject(),
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildStoreJsonLd(store: StoreJsonLdInput): JsonLdObject {
  const storeUrl = cleanText(store.url)
    ? canonicalUrl(store.url!)
    : storeCanonicalUrl(store.slug);

  const schema: JsonLdObject = {
    "@context": SCHEMA_CONTEXT,
    "@type": "OnlineStore",
    name: store.name.trim(),
    url: storeUrl,
  };

  const description = cleanText(store.description);
  if (description) {
    schema.description = description;
  }

  const images = cleanUrlList(store.image);
  const logo = cleanText(store.logo);
  if (images.length === 1) {
    schema.image = images[0];
  } else if (images.length > 1) {
    schema.image = images;
  } else if (logo) {
    schema.image = logo;
  }

  if (logo) {
    schema.logo = logo;
  }

  // Fail-closed privacy guard: emit telephone only when explicitly public.
  const telephone = store.isTelephonePublic ? cleanText(store.telephone) : undefined;
  if (telephone) {
    schema.telephone = telephone;
  }

  const streetAddress = cleanText(store.address);
  const locality = cleanText(store.location);
  const countryCode = cleanText(store.countryCode) ?? DEFAULT_COUNTRY_CODE;

  if (streetAddress) {
    const postalAddress: JsonLdObject = {
      "@type": "PostalAddress",
      streetAddress,
      addressCountry: countryCode,
    };
    if (locality) {
      postalAddress.addressLocality = locality;
    }
    schema.address = postalAddress;
  }

  const explicitAreas = cleanUrlList(store.areaServed);
  if (explicitAreas.length === 1) {
    schema.areaServed = explicitAreas[0];
  } else if (explicitAreas.length > 1) {
    schema.areaServed = explicitAreas;
  } else if (locality) {
    schema.areaServed = locality;
  }

  const sameAs = cleanUrlList(store.sameAs);
  if (sameAs.length > 0) {
    schema.sameAs = sameAs;
  }

  return schema;
}

function buildOfferObject(params: {
  url: string;
  price?: string;
  availability: typeof SCHEMA_IN_STOCK | typeof SCHEMA_OUT_OF_STOCK;
  sellerName: string;
}): JsonLdObject {
  const offer: JsonLdObject = {
    "@type": "Offer",
    url: params.url,
    priceCurrency: DEFAULT_CURRENCY,
    availability: params.availability,
    seller: {
      "@type": "Organization",
      name: params.sellerName,
    },
  };
  if (params.price !== undefined) {
    offer.price = params.price;
  }
  return offer;
}

export function buildProductJsonLd({
  store,
  product,
  variants,
}: BuildProductJsonLdInput): JsonLdObject {
  const productUrl = cleanText(product.url)
    ? canonicalUrl(product.url!)
    : productCanonicalUrl(store.slug, product.slug);

  const productName = product.name.trim();
  const sellerName = store.name.trim();
  const description = cleanText(product.description);
  const images = cleanUrlList(product.images);
  const category = cleanText(product.categoryName);
  const sku = cleanText(product.sku);

  const validVariants = (variants ?? []).filter((v) => Boolean(cleanText(v.name)));

  if (validVariants.length > 0) {
    const group: JsonLdObject = {
      "@context": SCHEMA_CONTEXT,
      "@type": "ProductGroup",
      name: productName,
      url: productUrl,
      productGroupID: cleanText(product.id) ?? product.slug.trim().toLowerCase(),
    };

    if (description) group.description = description;
    if (images.length > 0) group.image = images.length === 1 ? images[0] : images;
    if (category) group.category = category;

    group.hasVariant = validVariants.map((variant) => {
      const variantLabel = variant.name.trim();
      const variantUrl = cleanText(variant.url)
        ? canonicalUrl(variant.url!)
        : productUrl;
      const variantImage = cleanText(variant.image);
      const variantSku = cleanText(variant.sku);
      const variantAvailability = resolveAvailabilityUrl(
        variant.availability ?? product.availability,
        variant.quantity !== undefined ? variant.quantity : product.quantity,
      );
      const variantPrice = resolveAuthoritativePrice(product, variant.price);

      const variantNode: JsonLdObject = {
        "@type": "Product",
        name: variantLabel.toLowerCase().includes(productName.toLowerCase())
          ? variantLabel
          : `${productName} - ${variantLabel}`,
        url: variantUrl,
        offers: buildOfferObject({
          url: variantUrl,
          price: variantPrice,
          availability: variantAvailability,
          sellerName,
        }),
      };

      if (variantImage) {
        variantNode.image = variantImage;
      } else if (images.length > 0) {
        variantNode.image = images[0];
      }

      if (variantSku) {
        variantNode.sku = variantSku;
      }

      return variantNode;
    });

    return group;
  }

  const schema: JsonLdObject = {
    "@context": SCHEMA_CONTEXT,
    "@type": "Product",
    name: productName,
    url: productUrl,
    offers: buildOfferObject({
      url: productUrl,
      price: resolveAuthoritativePrice(product),
      availability: resolveAvailabilityUrl(
        product.availability,
        product.quantity,
      ),
      sellerName,
    }),
  };

  if (description) schema.description = description;
  if (images.length > 0) schema.image = images.length === 1 ? images[0] : images;
  if (category) schema.category = category;
  if (sku) schema.sku = sku;

  return schema;
}

export function buildBreadcrumbJsonLd(
  items: readonly BreadcrumbItem[],
): JsonLdObject {
  const validItems = items.filter(
    (entry) => Boolean(cleanText(entry.name)) && Boolean(cleanText(entry.url)),
  );

  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: validItems.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name.trim(),
      item: canonicalUrl(entry.url),
    })),
  };
}

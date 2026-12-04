import { isReservedSlug } from "@/src/lib/slugs";
import {
  ANALYTICS_EVENT_TYPES,
  type AnalyticsDeviceType,
  type AnalyticsEventType,
  type TrafficSource,
} from "./shared";

const BOT_USER_AGENT_RE =
  /(bot\b|crawler|spider|slurp|mediapartners|adsbot|bingpreview|facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|applebot|pinterest|gptbot|oai-searchbot|claudebot|anthropic-ai|perplexitybot|semrush|ahrefs|mj12bot|dotbot|bytespider|petalbot|yandex|baiduspider|duckduckbot|sogou|exabot|headlesschrome|phantomjs|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|newrelic|puppeteer|playwright|selenium|webdriver|curl\/|wget\/|python-requests|python-urllib|httpx|aiohttp|axios\/|node-fetch|undici|got\/|go-http-client|java\/|okhttp|ruby|php\/|postmanruntime|insomnia|scrapy|\bwhatsapp\/\d)/i;

const TABLET_UA_RE =
  /(ipad|tablet|playbook|silk)|(android(?!.*mobi))/i;

const MOBILE_UA_RE =
  /(mobile|iphone|ipod|android.*mobi|windows phone|blackberry|bb10|opera mini|iemobile)/i;

const EVENT_TYPE_SET: ReadonlySet<string> = new Set(ANALYTICS_EVENT_TYPES);
const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const STORE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/i;
const ENTITY_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

export interface SanitizedAnalyticsPayload {
  eventType: AnalyticsEventType;
  sessionId: string;
  storeSlugCandidate: string | null;
  path: string;
  productId: string | null;
  categoryId: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  isPreview: boolean;
  isDesignMode: boolean;
  metadata: Record<string, string | number | boolean> | null;
}

/**
 * Returns true if the User-Agent belongs to a known crawler, bot, headless
 * automation runner, or link-preview scraper (without blocking human mobile
 * browsers arriving from WhatsApp).
 */
export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true;
  const trimmed = ua.trim();
  if (trimmed.length < 8) return true;
  return BOT_USER_AGENT_RE.test(trimmed);
}

/**
 * Classifies device type from User-Agent string.
 */
export function detectDeviceType(
  ua: string | null | undefined,
): AnalyticsDeviceType {
  if (!ua) return "MOBILE";
  if (TABLET_UA_RE.test(ua)) return "TABLET";
  if (MOBILE_UA_RE.test(ua)) return "MOBILE";
  return "DESKTOP";
}

function stripPort(host: string): string {
  return host.split(":")[0].trim().toLowerCase();
}

/**
 * Parses an HTTP(S) referrer URL into normalized hostname (without `www.`) and pathname.
 */
export function extractReferrerDomain(
  rawReferrer: string | null | undefined,
): { domain: string | null; pathname: string | null } {
  if (!rawReferrer || typeof rawReferrer !== "string") {
    return { domain: null, pathname: null };
  }
  const trimmed = rawReferrer.trim().slice(0, 500);
  if (!trimmed) return { domain: null, pathname: null };

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { domain: null, pathname: null };
    }
    const domain = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return {
      domain: domain || null,
      pathname: parsed.pathname || "/",
    };
  } catch {
    return { domain: null, pathname: null };
  }
}

/**
 * Classifies first-touch attribution into SellExplore's canonical channels.
 */
export function classifyTrafficSource(input: {
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referrer?: string | null;
  storeSlug?: string | null;
  siteDomain?: string | null;
}): TrafficSource {
  const utmSource = (input.utmSource ?? "").trim().toLowerCase();
  const utmMedium = (input.utmMedium ?? "").trim().toLowerCase();
  const utmCampaign = (input.utmCampaign ?? "").trim().toLowerCase();

  // 1. Pooled Ads (explicit UTM tags used by SellExplore AdPool campaigns)
  if (
    utmSource === "ad_pool" ||
    utmSource === "adpool" ||
    utmSource === "pooled_ads" ||
    utmSource === "pooled-ads" ||
    utmSource === "sellexplore_ads" ||
    utmMedium === "ad_pool" ||
    utmMedium === "pooled_ads" ||
    utmCampaign.startsWith("adpool") ||
    utmCampaign.startsWith("pool_")
  ) {
    return "POOLED_ADS";
  }

  // 2. SellExplore Explore marketplace
  if (
    utmSource === "sellexplore" ||
    utmSource === "explore" ||
    utmSource === "marketplace" ||
    utmMedium === "explore"
  ) {
    return "EXPLORE";
  }

  // 3. Social / Search UTMs
  if (utmSource.includes("whatsapp") || utmSource === "wa") {
    return "WHATSAPP";
  }
  if (utmSource.includes("instagram") || utmSource === "ig") {
    return "INSTAGRAM";
  }
  if (utmSource.includes("tiktok") || utmSource === "tt") {
    return "TIKTOK";
  }
  if (utmSource.includes("facebook") || utmSource === "fb") {
    return "FACEBOOK";
  }
  if (utmSource === "x" || utmSource === "twitter" || utmSource === "t.co") {
    return "X";
  }
  if (
    utmSource.includes("google") ||
    utmSource.includes("bing") ||
    utmSource.includes("yahoo") ||
    utmSource.includes("duckduckgo") ||
    utmMedium === "organic"
  ) {
    return "SEARCH";
  }

  // 4. Referrer fallback
  const { domain } = extractReferrerDomain(input.referrer);
  if (!domain) {
    return "DIRECT";
  }

  const normalizedSite = stripPort(
    input.siteDomain || process.env.NEXT_PUBLIC_SITE_DOMAIN || "sellexplore.shop",
  ).replace(/^www\./, "");
  const storeSlug = (input.storeSlug ?? "").trim().toLowerCase();

  if (storeSlug && domain === `${storeSlug}.${normalizedSite}`) {
    return "DIRECT";
  }

  if (
    domain === normalizedSite ||
    domain === "sellexplore.shop" ||
    domain === "sellexplore.com"
  ) {
    return "EXPLORE";
  }

  if (domain === "wa.me" || domain.endsWith("whatsapp.com")) {
    return "WHATSAPP";
  }
  if (domain.endsWith("instagram.com") || domain === "l.instagram.com") {
    return "INSTAGRAM";
  }
  if (domain.endsWith("tiktok.com") || domain === "vm.tiktok.com") {
    return "TIKTOK";
  }
  if (
    domain.endsWith("facebook.com") ||
    domain === "fb.com" ||
    domain === "fb.me" ||
    domain === "l.facebook.com" ||
    domain === "lm.facebook.com"
  ) {
    return "FACEBOOK";
  }
  if (domain === "t.co" || domain.endsWith("twitter.com") || domain === "x.com") {
    return "X";
  }
  if (
    domain.includes("google.") ||
    domain.endsWith("bing.com") ||
    domain.endsWith("duckduckgo.com") ||
    domain.endsWith("search.yahoo.com") ||
    domain.endsWith("yandex.com")
  ) {
    return "SEARCH";
  }

  return "REFERRAL";
}

/**
 * Extracts tenant storeSlug strictly from the request Host header when the
 * storefront is accessed on `{storeSlug}.{siteDomain}`. Returns null on apex hosts.
 */
export function extractStoreSlugFromHost(
  host: string | null | undefined,
  siteDomain?: string | null,
): string | null {
  if (!host) return null;
  const cleanHost = host.trim().toLowerCase();
  const baseDomain = (
    siteDomain ||
    process.env.NEXT_PUBLIC_SITE_DOMAIN ||
    (process.env.NODE_ENV === "development" ? "localhost:3000" : "sellexplore.shop")
  )
    .trim()
    .toLowerCase();

  const hostWithoutPort = stripPort(cleanHost);
  const baseWithoutPort = stripPort(baseDomain);

  if (
    hostWithoutPort === baseWithoutPort ||
    hostWithoutPort === `www.${baseWithoutPort}`
  ) {
    return null;
  }

  if (hostWithoutPort.endsWith(`.${baseWithoutPort}`)) {
    const sub = hostWithoutPort.slice(
      0,
      hostWithoutPort.length - baseWithoutPort.length - 1,
    );
    if (!sub || sub.includes(".") || isReservedSlug(sub)) {
      return null;
    }
    return STORE_SLUG_RE.test(sub) ? sub : null;
  }

  return null;
}

/**
 * Normalizes a storefront path by stripping query/hash, stripping the leading
 * `/{storeSlug}` prefix on apex previews, and capping length.
 */
export function normalizeAnalyticsPath(
  rawPath: string | null | undefined,
  storeSlug?: string | null,
): string {
  if (!rawPath || typeof rawPath !== "string") return "/";
  const withoutHashOrQuery = rawPath.split(/[?#]/)[0]?.trim() || "/";
  let normalized = withoutHashOrQuery.startsWith("/")
    ? withoutHashOrQuery
    : `/${withoutHashOrQuery}`;
  normalized = normalized.replace(/\/{2,}/g, "/");

  if (storeSlug) {
    const prefix = `/${storeSlug.trim().toLowerCase()}`;
    const lower = normalized.toLowerCase();
    if (lower === prefix) {
      normalized = "/";
    } else if (lower.startsWith(`${prefix}/`)) {
      normalized = normalized.slice(prefix.length) || "/";
    }
  }

  if (normalized.length > 1 && normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1);
  }

  return normalized.slice(0, 200) || "/";
}

function sanitizeOptionalText(
  value: unknown,
  maxLength: number,
): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLength);
}

function sanitizeOptionalId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || !ENTITY_ID_RE.test(trimmed)) return null;
  return trimmed;
}

function sanitizeMetadata(
  value: unknown,
): Record<string, string | number | boolean> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const out: Record<string, string | number | boolean> = {};
  let keys = 0;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (keys >= 8) break;
    const cleanKey = k.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 32);
    if (!cleanKey) continue;
    if (typeof v === "string") {
      out[cleanKey] = v.replace(/[\u0000-\u001F\u007F]/g, "").slice(0, 120);
      keys++;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      out[cleanKey] = v;
      keys++;
    } else if (typeof v === "boolean") {
      out[cleanKey] = v;
      keys++;
    }
  }
  if (keys === 0) return null;
  if (JSON.stringify(out).length > 512) return null;
  return out;
}

/**
 * Validates and sanitizes an incoming `/api/analytics/collect` payload.
 * Intentionally ignores any client-supplied `storeId` so store resolution
 * remains strictly server-side.
 */
export function sanitizeCollectPayload(
  rawBody: unknown,
  options: { host?: string | null; siteDomain?: string | null },
): SanitizedAnalyticsPayload | null {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return null;
  }
  const body = rawBody as Record<string, unknown>;

  const eventTypeRaw =
    typeof body.eventType === "string" ? body.eventType.trim().toUpperCase() : "";
  if (!EVENT_TYPE_SET.has(eventTypeRaw)) {
    return null;
  }

  const sessionId =
    typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!SESSION_ID_RE.test(sessionId)) {
    return null;
  }

  const hostSlug = extractStoreSlugFromHost(options.host, options.siteDomain);
  let bodySlug: string | null = null;
  if (typeof body.storeSlug === "string") {
    const candidate = body.storeSlug.trim().toLowerCase();
    if (STORE_SLUG_RE.test(candidate) && !isReservedSlug(candidate)) {
      bodySlug = candidate;
    }
  }

  const storeSlugCandidate = hostSlug ?? bodySlug;
  if (!storeSlugCandidate) {
    return null;
  }

  const path = normalizeAnalyticsPath(
    typeof body.path === "string" ? body.path : "/",
    storeSlugCandidate,
  );

  return {
    eventType: eventTypeRaw as AnalyticsEventType,
    sessionId,
    storeSlugCandidate,
    path,
    productId: sanitizeOptionalId(body.productId),
    categoryId: sanitizeOptionalId(body.categoryId),
    referrer: sanitizeOptionalText(body.referrer, 500),
    utmSource: sanitizeOptionalText(body.utmSource, 80),
    utmMedium: sanitizeOptionalText(body.utmMedium, 80),
    utmCampaign: sanitizeOptionalText(body.utmCampaign, 80),
    isPreview: Boolean(body.isPreview),
    isDesignMode: Boolean(body.isDesignMode),
    metadata: sanitizeMetadata(body.metadata),
  };
}

export function shouldDropAnalyticsRequest(params: {
  userAgent?: string | null;
  isPreview?: boolean;
  isDesignMode?: boolean;
  refererUrl?: string | null;
  draftPreviewHeader?: string | null;
  previewThemeHeader?: string | null;
  authenticatedUserId?: string | null;
  authenticatedStoreId?: string | null;
  storeId?: string | null;
  storeOwnerId?: string | null;
}): { drop: boolean; reason?: "bot" | "preview" | "owner" } {
  if (isBotUserAgent(params.userAgent)) {
    return { drop: true, reason: "bot" };
  }

  if (
    params.isPreview ||
    params.isDesignMode ||
    params.draftPreviewHeader === "1" ||
    Boolean(params.previewThemeHeader)
  ) {
    return { drop: true, reason: "preview" };
  }

  if (params.refererUrl) {
    try {
      const refUrl = new URL(params.refererUrl);
      if (
        refUrl.searchParams.get("preview") === "1" ||
        refUrl.searchParams.has("previewThemeId")
      ) {
        return { drop: true, reason: "preview" };
      }
    } catch {
      // Ignore malformed referer URL
    }
  }

  if (
    (params.authenticatedUserId &&
      params.storeOwnerId &&
      params.authenticatedUserId === params.storeOwnerId) ||
    (params.authenticatedStoreId &&
      params.storeId &&
      params.authenticatedStoreId === params.storeId)
  ) {
    return { drop: true, reason: "owner" };
  }

  return { drop: false };
}

/**
 * CHECKOUT_START events carrying `stage=order_created` + `orderId` are pure
 * attribution links (session → order) and must not inflate funnel counters.
 */
export function isOrderAttributionMarker(
  eventType: AnalyticsEventType,
  metadata: Record<string, string | number | boolean> | null | undefined,
): boolean {
  return (
    eventType === "CHECKOUT_START" &&
    metadata?.stage === "order_created" &&
    typeof metadata.orderId === "string" &&
    metadata.orderId.length > 0
  );
}

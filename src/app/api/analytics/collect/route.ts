import crypto from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { getServerAuthSession, hasSessionCookie } from "@/src/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import {
  classifyTrafficSource,
  detectDeviceType,
  extractReferrerDomain,
  isBotUserAgent,
  isOrderAttributionMarker,
  sanitizeCollectPayload,
  shouldDropAnalyticsRequest,
} from "@/src/lib/analytics/classify";
import {
  getLagosDateKey,
  getLagosHour,
} from "@/src/lib/analytics/timezone";
import type { Prisma } from "@prisma/client";

const MAX_BODY_BYTES = 4096;

function buildDailyVisitorHash(params: {
  ip: string;
  userAgent: string;
  storeId: string;
  dayKey: string;
}): string {
  const salt =
    process.env.ANALYTICS_HASH_SALT ||
    process.env.NEXTAUTH_SECRET ||
    "riffcommerce-analytics-salt";
  return crypto
    .createHash("sha256")
    .update(
      `${params.ip}|${params.userAgent}|${params.storeId}|${params.dayKey}|${salt}`,
    )
    .digest("hex")
    .slice(0, 32);
}

function sanitizeGeoHeader(
  value: string | null,
  maxLength: number,
  uppercase = false,
): string | null {
  if (!value) return null;
  let decoded = value.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw trimmed value if header is not percent-encoded
  }
  const cleaned = decoded.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return null;
  const truncated = cleaned.slice(0, maxLength);
  return uppercase ? truncated.toUpperCase() : truncated;
}

export async function POST(req: NextRequest) {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const userAgent = req.headers.get("user-agent") ?? "";
  if (isBotUserAgent(userAgent)) {
    return NextResponse.json(
      { accepted: true, ignored: "bot" },
      { status: 202 },
    );
  }

  const draftPreviewHeader = req.headers.get("x-draft-preview");
  const previewThemeHeader = req.headers.get("x-preview-theme-id");
  const refererHeader = req.headers.get("referer");

  const payload = sanitizeCollectPayload(parsedBody, {
    host: req.headers.get("host"),
    siteDomain: process.env.NEXT_PUBLIC_SITE_DOMAIN,
  });

  if (!payload) {
    return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
  }

  const preStoreCheck = shouldDropAnalyticsRequest({
    userAgent,
    isPreview: payload.isPreview,
    isDesignMode: payload.isDesignMode,
    refererUrl: refererHeader,
    draftPreviewHeader,
    previewThemeHeader,
  });
  if (preStoreCheck.drop) {
    return NextResponse.json(
      { accepted: true, ignored: preStoreCheck.reason ?? "filtered" },
      { status: 202 },
    );
  }

  const ip = getClientIp(req.headers);
  const ipRate = checkRateLimit("analytics:ip", ip, 120, 60_000);
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      {
        status: 429,
        headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
      },
    );
  }

  const sessionRate = checkRateLimit(
    "analytics:session",
    `${ip}:${payload.sessionId}`,
    60,
    60_000,
  );
  if (!sessionRate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      {
        status: 429,
        headers: { "Retry-After": String(sessionRate.retryAfterSeconds) },
      },
    );
  }

  // Strictly resolve store on the server from storeSlug/Host (never client storeId)
  const store = await prisma.store.findUnique({
    where: { slug: payload.storeSlugCandidate!.toLowerCase() },
    select: {
      id: true,
      slug: true,
      ownerId: true,
      suspendedAt: true,
    },
  });

  if (!store || store.suspendedAt) {
    return NextResponse.json(
      { accepted: true, ignored: "store_unavailable" },
      { status: 202 },
    );
  }

  // Check store owner self-visit only when a NextAuth session cookie is present
  if (await hasSessionCookie()) {
    const session = await getServerAuthSession();
    const ownerCheck = shouldDropAnalyticsRequest({
      userAgent,
      authenticatedUserId: session?.user?.id,
      authenticatedStoreId: session?.user?.storeId,
      storeId: store.id,
      storeOwnerId: store.ownerId,
    });
    if (ownerCheck.drop) {
      return NextResponse.json(
        { accepted: true, ignored: ownerCheck.reason ?? "owner" },
        { status: 202 },
      );
    }
  }

  const now = new Date();
  const dayKey = getLagosDateKey(now);
  const hourKey = String(getLagosHour(now));

  const deviceType = detectDeviceType(userAgent);
  const { domain: referrerDomain } = extractReferrerDomain(payload.referrer);
  const trafficSource = classifyTrafficSource({
    utmSource: payload.utmSource,
    utmMedium: payload.utmMedium,
    utmCampaign: payload.utmCampaign,
    referrer: payload.referrer,
    storeSlug: store.slug,
    siteDomain: process.env.NEXT_PUBLIC_SITE_DOMAIN,
  });

  const country = sanitizeGeoHeader(
    req.headers.get("x-vercel-ip-country"),
    8,
    true,
  );
  const region = sanitizeGeoHeader(
    req.headers.get("x-vercel-ip-country-region"),
    32,
  );

  const visitorHash = buildDailyVisitorHash({
    ip,
    userAgent,
    storeId: store.id,
    dayKey,
  });

  after(async () => {
    try {
      // Product ownership check is not race-sensitive, so it stays outside the
      // transaction to keep the locked section short.
      const validProduct = payload.productId
        ? await prisma.product.findFirst({
            where: { id: payload.productId, storeId: store.id },
            select: { id: true },
          })
        : null;
      const verifiedProductId = validProduct?.id ?? null;
      const isOrderLinkMarker = isOrderAttributionMarker(
        payload.eventType,
        payload.metadata,
      );

      // Insert raw event and atomically claim daily session/visitor dedupe keys
      // inside one transaction. PostgreSQL's unique PK on
      // `store_analytics_daily_dedupes` guarantees that concurrent first-paint
      // events (e.g. PAGE_VIEW + PRODUCT_VIEW) only return a row once, eliminating
      // the check-then-insert double-counting race without advisory locks.
      await prisma.$transaction(async (tx) => {
        await tx.storeAnalyticsEvent.create({
          data: {
            storeId: store.id,
            sessionId: payload.sessionId,
            visitorHash,
            eventType: payload.eventType,
            path: payload.path,
            productId: verifiedProductId,
            categoryId: payload.categoryId,
            referrerDomain,
            trafficSource,
            utmSource: payload.utmSource,
            utmMedium: payload.utmMedium,
            utmCampaign: payload.utmCampaign,
            deviceType,
            country,
            region,
            metadata: (payload.metadata ?? undefined) as
              | Prisma.InputJsonValue
              | undefined,
            createdAt: now,
          },
        });

        // Order-link markers only feed channel attribution; never claim a
        // session/visitor dedupe slot or increment funnel/rollup counters.
        if (isOrderLinkMarker) return;

        // Deterministic order ('session' then 'visitor') prevents lock-order deadlocks.
        const sessionClaim = await tx.$queryRaw<Array<{ claimed: number }>>`
          INSERT INTO "store_analytics_daily_dedupes" (
            "store_id",
            "bucket_date",
            "kind",
            "dedupe_key",
            "created_at"
          )
          VALUES (
            ${store.id},
            ${dayKey}::date,
            'session',
            ${payload.sessionId},
            NOW()
          )
          ON CONFLICT ("store_id", "bucket_date", "kind", "dedupe_key") DO NOTHING
          RETURNING 1 AS claimed
        `;

        const visitorClaim = await tx.$queryRaw<Array<{ claimed: number }>>`
          INSERT INTO "store_analytics_daily_dedupes" (
            "store_id",
            "bucket_date",
            "kind",
            "dedupe_key",
            "created_at"
          )
          VALUES (
            ${store.id},
            ${dayKey}::date,
            'visitor',
            ${visitorHash},
            NOW()
          )
          ON CONFLICT ("store_id", "bucket_date", "kind", "dedupe_key") DO NOTHING
          RETURNING 1 AS claimed
        `;

        const isNewSession = sessionClaim.length > 0;
        const isNewVisitor = visitorClaim.length > 0;

        const incSession = isNewSession ? 1 : 0;
        const incVisitor = isNewVisitor ? 1 : 0;
        const incPageView = payload.eventType === "PAGE_VIEW" ? 1 : 0;
        const incProductView = payload.eventType === "PRODUCT_VIEW" ? 1 : 0;
        const incCartAdd = payload.eventType === "ADD_TO_CART" ? 1 : 0;
        const incWhatsapp = payload.eventType === "WHATSAPP_CLICK" ? 1 : 0;
        const incCheckout = payload.eventType === "CHECKOUT_START" ? 1 : 0;
        const incLandingPage =
          isNewSession && payload.eventType === "PAGE_VIEW" ? 1 : 0;
        const hasHourlyActivity =
          incSession > 0 || incPageView > 0 || incWhatsapp > 0 || incCheckout > 0;
        const geoKey = country ? (region ? `${country}:${region}` : country) : "";

        const dailyId = crypto.randomUUID();
        const initialSourceBreakdown = JSON.stringify({
          [trafficSource]: {
            sessions: incSession,
            whatsappClicks: incWhatsapp,
            checkoutStarts: incCheckout,
          },
        });
        const initialDeviceBreakdown = JSON.stringify(
          incSession > 0 ? { [deviceType]: incSession } : {},
        );
        const initialLandingPages = JSON.stringify(
          incLandingPage > 0 ? { [payload.path]: incLandingPage } : {},
        );
        const initialGeoBreakdown = JSON.stringify(
          incSession > 0 && geoKey ? { [geoKey]: incSession } : {},
        );
        const initialHourlyBreakdown = JSON.stringify(
          hasHourlyActivity
            ? {
                [hourKey]: {
                  sessions: incSession,
                  pageViews: incPageView,
                  whatsappClicks: incWhatsapp,
                  checkoutStarts: incCheckout,
                },
              }
            : {},
        );

        await tx.$executeRaw`
          INSERT INTO "store_daily_metrics" (
            "id",
            "store_id",
            "date",
            "sessions",
            "unique_visitors",
            "page_views",
            "product_views",
            "cart_adds",
            "whatsapp_clicks",
            "checkout_starts",
            "source_breakdown",
            "device_breakdown",
            "landing_pages",
            "geo_breakdown",
            "hourly_breakdown",
            "updated_at"
          )
          VALUES (
            ${dailyId},
            ${store.id},
            ${dayKey}::date,
            ${incSession},
            ${incVisitor},
            ${incPageView},
            ${incProductView},
            ${incCartAdd},
            ${incWhatsapp},
            ${incCheckout},
            ${initialSourceBreakdown}::jsonb,
            ${initialDeviceBreakdown}::jsonb,
            ${initialLandingPages}::jsonb,
            ${initialGeoBreakdown}::jsonb,
            ${initialHourlyBreakdown}::jsonb,
            NOW()
          )
          ON CONFLICT ("store_id", "date") DO UPDATE SET
            "sessions" = "store_daily_metrics"."sessions" + ${incSession},
            "unique_visitors" = "store_daily_metrics"."unique_visitors" + ${incVisitor},
            "page_views" = "store_daily_metrics"."page_views" + ${incPageView},
            "product_views" = "store_daily_metrics"."product_views" + ${incProductView},
            "cart_adds" = "store_daily_metrics"."cart_adds" + ${incCartAdd},
            "whatsapp_clicks" = "store_daily_metrics"."whatsapp_clicks" + ${incWhatsapp},
            "checkout_starts" = "store_daily_metrics"."checkout_starts" + ${incCheckout},
            "source_breakdown" = jsonb_set(
              COALESCE("store_daily_metrics"."source_breakdown", '{}'::jsonb),
              ARRAY[${trafficSource}],
              jsonb_build_object(
                'sessions', COALESCE(("store_daily_metrics"."source_breakdown" -> ${trafficSource} ->> 'sessions')::int, 0) + ${incSession},
                'whatsappClicks', COALESCE(("store_daily_metrics"."source_breakdown" -> ${trafficSource} ->> 'whatsappClicks')::int, 0) + ${incWhatsapp},
                'checkoutStarts', COALESCE(("store_daily_metrics"."source_breakdown" -> ${trafficSource} ->> 'checkoutStarts')::int, 0) + ${incCheckout}
              ),
              true
            ),
            "device_breakdown" = CASE
              WHEN ${incSession} > 0 THEN jsonb_set(
                COALESCE("store_daily_metrics"."device_breakdown", '{}'::jsonb),
                ARRAY[${deviceType}],
                to_jsonb(COALESCE(("store_daily_metrics"."device_breakdown" ->> ${deviceType})::int, 0) + ${incSession}),
                true
              )
              ELSE "store_daily_metrics"."device_breakdown"
            END,
            "landing_pages" = CASE
              WHEN ${incLandingPage} > 0 THEN jsonb_set(
                COALESCE("store_daily_metrics"."landing_pages", '{}'::jsonb),
                ARRAY[${payload.path}],
                to_jsonb(COALESCE(("store_daily_metrics"."landing_pages" ->> ${payload.path})::int, 0) + ${incLandingPage}),
                true
              )
              ELSE "store_daily_metrics"."landing_pages"
            END,
            "geo_breakdown" = CASE
              WHEN ${incSession} > 0 AND ${geoKey} <> '' THEN jsonb_set(
                COALESCE("store_daily_metrics"."geo_breakdown", '{}'::jsonb),
                ARRAY[${geoKey}],
                to_jsonb(COALESCE(("store_daily_metrics"."geo_breakdown" ->> ${geoKey})::int, 0) + ${incSession}),
                true
              )
              ELSE "store_daily_metrics"."geo_breakdown"
            END,
            "hourly_breakdown" = CASE
              WHEN ${hasHourlyActivity} THEN jsonb_set(
                COALESCE("store_daily_metrics"."hourly_breakdown", '{}'::jsonb),
                ARRAY[${hourKey}],
                jsonb_build_object(
                  'sessions', COALESCE(("store_daily_metrics"."hourly_breakdown" -> ${hourKey} ->> 'sessions')::int, 0) + ${incSession},
                  'pageViews', COALESCE(("store_daily_metrics"."hourly_breakdown" -> ${hourKey} ->> 'pageViews')::int, 0) + ${incPageView},
                  'whatsappClicks', COALESCE(("store_daily_metrics"."hourly_breakdown" -> ${hourKey} ->> 'whatsappClicks')::int, 0) + ${incWhatsapp},
                  'checkoutStarts', COALESCE(("store_daily_metrics"."hourly_breakdown" -> ${hourKey} ->> 'checkoutStarts')::int, 0) + ${incCheckout}
                ),
                true
              )
              ELSE "store_daily_metrics"."hourly_breakdown"
            END,
            "updated_at" = NOW()
        `;

        if (
          verifiedProductId &&
          (incProductView > 0 || incCartAdd > 0 || incWhatsapp > 0)
        ) {
          const productDailyId = crypto.randomUUID();
          await tx.$executeRaw`
            INSERT INTO "store_product_daily_metrics" (
              "id",
              "store_id",
              "product_id",
              "date",
              "views",
              "cart_adds",
              "whatsapp_clicks",
              "updated_at"
            )
            VALUES (
              ${productDailyId},
              ${store.id},
              ${verifiedProductId},
              ${dayKey}::date,
              ${incProductView},
              ${incCartAdd},
              ${incWhatsapp},
              NOW()
            )
            ON CONFLICT ("store_id", "product_id", "date") DO UPDATE SET
              "views" = "store_product_daily_metrics"."views" + ${incProductView},
              "cart_adds" = "store_product_daily_metrics"."cart_adds" + ${incCartAdd},
              "whatsapp_clicks" = "store_product_daily_metrics"."whatsapp_clicks" + ${incWhatsapp},
              "updated_at" = NOW()
          `;
        }
      }, { timeout: 10_000 });
    } catch (error) {
      console.error("[analytics/collect] background persist failed:", error);
    }
  });

  return NextResponse.json({ accepted: true }, { status: 202 });
}

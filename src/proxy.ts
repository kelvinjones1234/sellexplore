import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import {
  getAuthSecret,
  RATE_LIMITS,
  SESSION_COOKIE_NAMES,
} from "@/src/lib/auth/config";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import { isAdminRole } from "@/src/lib/auth/roles";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import { isReservedSlug } from "@/src/lib/slugs";

const APEX_ONLY_PREFIXES = [
  "/dashboard",
  "/admin",
  "/onboarding",
  "/signin",
  "/signup",
  "/verify-email",
  "/password-recovery",
  "/wholesale",
  "/clone",
];

function isAdminPagePath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isAdminApiPath(pathname: string): boolean {
  return pathname === "/api/admin" || pathname.startsWith("/api/admin/");
}

const STEALTH_404_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404: This page could not be found.</title><style>body{margin:0;color:#000;background:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;height:100vh;display:flex;align-items:center;justify-content:center}.c{display:flex;align-items:center;gap:20px}h1{margin:0;padding-right:20px;border-right:1px solid rgba(0,0,0,.3);font-size:24px;font-weight:500;line-height:49px}h2{margin:0;font-size:14px;font-weight:400;line-height:49px}</style></head><body><div class="c"><h1>404</h1><h2>This page could not be found.</h2></div></body></html>`;

function buildStealthNotFoundResponse(): NextResponse {
  return new NextResponse(STEALTH_404_HTML, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

function isApexOnlyPath(pathname: string): boolean {
  return APEX_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isSessionCookieName(name: string): boolean {
  return SESSION_COOKIE_NAMES.some(
    (base) => name === base || name.startsWith(`${base}.`),
  );
}

function clearSessionCookies(
  req: NextRequest,
  res: NextResponse,
): NextResponse {
  const namesToClear = new Set<string>(SESSION_COOKIE_NAMES);
  for (const cookie of req.cookies.getAll()) {
    if (isSessionCookieName(cookie.name)) {
      namesToClear.add(cookie.name);
    }
  }
  for (const name of namesToClear) {
    res.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: name.startsWith("__Secure-"),
    });
  }
  return res;
}

export default async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  const hostname = req.headers.get("host") || "";

  // Strip untrusted client headers before setting trusted internal headers.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.delete("x-draft-preview");
  requestHeaders.delete("x-preview-theme-id");
  requestHeaders.delete("x-storefront-base-path");

  // Surface ?preview=1 and ?previewThemeId=<uuid> to server components cleanly.
  if (url.searchParams.get("preview") === "1") {
    requestHeaders.set("x-draft-preview", "1");
  }
  const previewThemeId = url.searchParams.get("previewThemeId")?.trim();
  if (previewThemeId && /^[a-z0-9-]{8,64}$/i.test(previewThemeId)) {
    requestHeaders.set("x-preview-theme-id", previewThemeId);
  }
  const withHeaders = () =>
    NextResponse.next({ request: { headers: requestHeaders } });

  // Rate limit only credentials sign-in attempts (not /api/auth/session or signout).
  if (
    req.method === "POST" &&
    url.pathname === "/api/auth/callback/credentials"
  ) {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(
      "auth:credentials",
      ip,
      RATE_LIMITS.credentialsIp.max,
      RATE_LIMITS.credentialsIp.windowMs,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many login attempts. Please try again later.",
          url: new URL("/signin?error=TooManyRequests", req.url).toString(),
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }
  }

  // ==========================================
  // 1. SUBDOMAIN ROUTING (Public Storefronts)
  // ==========================================
  const isLocal = process.env.NODE_ENV === "development";
  const baseDomain =
    process.env.NEXT_PUBLIC_SITE_DOMAIN ||
    (isLocal ? "localhost:3000" : "riff.shop");

  if (
    hostname !== baseDomain &&
    hostname.endsWith(`.${baseDomain}`) &&
    !hostname.startsWith("www.")
  ) {
    const subdomain = hostname.replace(`.${baseDomain}`, "");
    requestHeaders.set("x-storefront-base-path", "");

    // API routes (e.g. buyer invoice PDF downloads) live at root /api/*, not /${subdomain}/api/*.
    // Block /api/admin/* on tenant subdomains so admin endpoints are apex-only.
    if (url.pathname.startsWith("/api/")) {
      if (isAdminApiPath(url.pathname)) {
        return NextResponse.json({ error: "Not Found" }, { status: 404 });
      }
      return withHeaders();
    }

    // Extensionless social preview routes live at root (/opengraph-image, /twitter-image).
    if (
      url.pathname === "/opengraph-image" ||
      url.pathname.startsWith("/opengraph-image/") ||
      url.pathname === "/twitter-image" ||
      url.pathname.startsWith("/twitter-image/")
    ) {
      return withHeaders();
    }

    if (isApexOnlyPath(url.pathname)) {
      return NextResponse.redirect(
        new URL(
          `${url.protocol}//${baseDomain}${url.pathname}${url.search}`,
          req.url,
        ),
      );
    }

    // Defensive guard against double-prefixed links like store.riff.shop/store/...
    if (
      url.pathname === `/${subdomain}` ||
      url.pathname.startsWith(`/${subdomain}/`)
    ) {
      const stripped = url.pathname.slice(subdomain.length + 1) || "/";
      return NextResponse.redirect(
        new URL(`${url.protocol}//${hostname}${stripped}${url.search}`, req.url),
        { status: 301 },
      );
    }

    return NextResponse.rewrite(
      new URL(`/${subdomain}${url.pathname}${url.search}`, req.url),
      { request: { headers: requestHeaders } },
    );
  }

  // In production on the apex domain, canonicalize non-preview storefront
  // product URLs to the store's subdomain via 301 Permanent Redirect.
  if (
    process.env.NODE_ENV === "production" &&
    url.searchParams.get("preview") !== "1" &&
    !url.searchParams.get("previewThemeId")
  ) {
    const apexProductMatch = url.pathname.match(
      /^\/([^/]+)\/(p|product)\/([^/]+)$/,
    );
    if (apexProductMatch) {
      const [, storeSlug, routeType, productSlug] = apexProductMatch;
      if (storeSlug && !isReservedSlug(storeSlug)) {
        return NextResponse.redirect(
          new URL(
            `${url.protocol}//${storeSlug}.${baseDomain}/${routeType}/${productSlug}${url.search}`,
            req.url,
          ),
          { status: 301 },
        );
      }
    }
  }

  // ==========================================
  // 2. AUTHENTICATION LOGIC (Main Domain)
  // ==========================================
  const isAuthRoute =
    url.pathname === "/signin" || url.pathname === "/signup";
  const isAdminPageRoute = isAdminPagePath(url.pathname);
  const isAdminApiRoute = isAdminApiPath(url.pathname);
  const isSellerRoute =
    url.pathname.startsWith("/dashboard") ||
    url.pathname.startsWith("/onboarding");

  // Clear stale session cookies when redirected with ?sessionExpired=1, and let
  // the Server Components handle verified signed-in redirects via DB session.
  if (isAuthRoute) {
    if (url.searchParams.get("sessionExpired") === "1") {
      return clearSessionCookies(req, withHeaders());
    }
    return withHeaders();
  }

  if (!isAdminPageRoute && !isAdminApiRoute && !isSellerRoute) {
    return withHeaders();
  }

  const token = await getToken({
    req,
    secret: getAuthSecret(),
    secureCookie: process.env.NODE_ENV === "production",
  });

  if (!token) {
    if (isAdminApiRoute) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const signInUrl = new URL("/signin", req.url);
    signInUrl.searchParams.set("callbackUrl", `${url.pathname}${url.search}`);
    return NextResponse.redirect(signInUrl);
  }

  if (Boolean(token.revoked)) {
    if (isAdminApiRoute) {
      return clearSessionCookies(
        req,
        NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      );
    }
    return clearSessionCookies(
      req,
      NextResponse.redirect(new URL("/signin?sessionExpired=1", req.url)),
    );
  }

  const userRole = (token.role as string)?.toUpperCase() || "SELLER";
  const hasStore = Boolean(token.hasStore);

  // Protect Admin API Routes (fail closed with 403 JSON)
  if (isAdminApiRoute) {
    if (!isAdminRole(userRole)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      (url.pathname === "/api/admin/templates" ||
        url.pathname.startsWith("/api/admin/templates/") ||
        url.pathname === "/api/admin/upload") &&
      userRole !== "SUPER_ADMIN"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return withHeaders();
  }

  // Protect Admin Page Routes (stealth 404 for authenticated non-admins)
  if (isAdminPageRoute) {
    if (!isAdminRole(userRole)) {
      return buildStealthNotFoundResponse();
    }
    if (
      (url.pathname === "/admin/settings" ||
        url.pathname.startsWith("/admin/settings/") ||
        url.pathname === "/admin/templates" ||
        url.pathname.startsWith("/admin/templates/")) &&
      userRole !== "SUPER_ADMIN"
    ) {
      return buildStealthNotFoundResponse();
    }
    if (url.pathname === "/admin/dashboard") {
      return NextResponse.redirect(new URL("/admin/overview", req.url));
    }
    return withHeaders();
  }

  // Protect Seller Routes
  if (isAdminRole(userRole)) {
    return NextResponse.redirect(new URL("/admin/overview", req.url));
  }
  if (url.pathname.startsWith("/dashboard") && !hasStore) {
    return NextResponse.redirect(new URL("/onboarding", req.url));
  }
  if (url.pathname.startsWith("/onboarding") && hasStore) {
    const safeCallback = sanitizeCallbackUrl(
      url.searchParams.get("callbackUrl"),
      "/dashboard",
    );
    return NextResponse.redirect(new URL(safeCallback, req.url));
  }

  return withHeaders();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

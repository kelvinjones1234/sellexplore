import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

// Per-IP throttle on auth callbacks (login brute-force mitigation). In-memory
// state is per-instance; acceptable for a single deployment, upgrade to a
// shared store (Upstash/Redis) when running multiple instances.
const AUTH_MAX_ATTEMPTS = 5;
const AUTH_WINDOW_MS = 60_000;
const authAttempts = new Map<string, number[]>();

function isAuthRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - AUTH_WINDOW_MS;
  const timestamps = (authAttempts.get(ip) || []).filter(
    (t) => t > windowStart,
  );
  if (timestamps.length >= AUTH_MAX_ATTEMPTS) {
    authAttempts.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  authAttempts.set(ip, timestamps);
  return false;
}

export default withAuth(
  function middleware(req) {
    const url = req.nextUrl;
    const hostname = req.headers.get("host") || "";

    // Surface ?preview=1 to server components (layouts don't receive
    // searchParams) by injecting a request header the layout can read.
    let requestHeaders = req.headers;
    if (url.searchParams.get("preview") === "1") {
      requestHeaders = new Headers(requestHeaders);
      requestHeaders.set("x-draft-preview", "1");
    }
    const withPreview = () =>
      requestHeaders === req.headers
        ? NextResponse.next()
        : NextResponse.next({ request: { headers: requestHeaders } });

    // Rate limit login/signup API callbacks before anything else.
    if (req.method === "POST" && url.pathname.startsWith("/api/auth")) {
      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        "unknown";
      if (isAuthRateLimited(ip)) {
        return NextResponse.json(
          { error: "Too many attempts. Please try again later." },
          { status: 429 },
        );
      }
    }

    // ==========================================
    // 1. SUBDOMAIN ROUTING (Public Storefronts)
    // ==========================================
    const isLocal = process.env.NODE_ENV === "development";
    // Base domain for subdomain storefronts (from env so you can switch
    // between production and development). Production: sellexplore.shop,
    // Development: localhost:3000.
    const baseDomain =
      process.env.NEXT_PUBLIC_SITE_DOMAIN || (isLocal ? "localhost:3000" : "sellexplore.shop");

    // Check if the current request is for a subdomain
    if (
      hostname !== baseDomain &&
      hostname.endsWith(`.${baseDomain}`) &&
      !hostname.startsWith("www.")
    ) {
      const subdomain = hostname.replace(`.${baseDomain}`, "");

      // Prevent users from accessing the dashboard via a subdomain
      // (Forces them to use the main domain for admin tasks)
      if (
        url.pathname.startsWith("/dashboard") ||
        url.pathname.startsWith("/admin")
      ) {
        return NextResponse.redirect(
          new URL(`${url.protocol}//${baseDomain}${url.pathname}`, req.url),
        );
      }

      // Rewrite the request internally to /[subdomain]/...
      return NextResponse.rewrite(
        new URL(`/${subdomain}${url.pathname}${url.search}`, req.url),
        { request: { headers: requestHeaders } },
      );
    }

    // ==========================================
    // 2. AUTHENTICATION LOGIC (Main Domain)
    // ==========================================
    const token = req.nextauth.token;
    const userRole = (token?.role as string)?.toUpperCase() || "SELLER";
    const isLoggedIn = !!token;

    // Check for exact paths since (auth) route group is omitted from the URL
    const isAuthRoute =
      url.pathname === "/signin" || url.pathname === "/signup";
    const isAdminRoute = url.pathname.startsWith("/admin");
    const isSellerRoute =
      url.pathname.startsWith("/dashboard") ||
      url.pathname.startsWith("/onboarding");

    // Handle Auth Pages
    if (isAuthRoute) {
      if (isLoggedIn) {
        const redirectTo =
          userRole === "SUPER_ADMIN" ? "/admin/dashboard" : "/dashboard";
        return NextResponse.redirect(new URL(redirectTo, req.url));
      }
      return withPreview();
    }

    // Protect Admin Routes
    if (isAdminRoute) {
      if (!isLoggedIn) {
        return NextResponse.redirect(new URL("/signin", req.url));
      }
      if (userRole !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      return withPreview();
    }

    // Protect Seller Routes
    if (isSellerRoute) {
      if (!isLoggedIn) {
        return NextResponse.redirect(new URL("/signin", req.url));
      }
      if (userRole === "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/admin/dashboard", req.url));
      }
      return withPreview();
    }

    return withPreview();
  },
  {
    callbacks: {
      authorized({ req, token }) {
        const pathname = req.nextUrl.pathname;

        // Strictly enforce token for these paths.
        // For everything else (including public subdomains), let the middleware handle it.
        if (
          pathname.startsWith("/admin") ||
          pathname.startsWith("/dashboard") ||
          pathname.startsWith("/onboarding")
        ) {
          return !!token;
        }

        // Return true to allow public access to storefronts and auth pages
        return true;
      },
    },
  },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const url = req.nextUrl;
    const hostname = req.headers.get("host") || "";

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
      return NextResponse.next();
    }

    // Protect Admin Routes
    if (isAdminRoute) {
      if (!isLoggedIn) {
        return NextResponse.redirect(new URL("/signin", req.url));
      }
      if (userRole !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      return NextResponse.next();
    }

    // Protect Seller Routes
    if (isSellerRoute) {
      if (!isLoggedIn) {
        return NextResponse.redirect(new URL("/signin", req.url));
      }
      if (userRole === "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/admin/dashboard", req.url));
      }
      return NextResponse.next();
    }

    return NextResponse.next();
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

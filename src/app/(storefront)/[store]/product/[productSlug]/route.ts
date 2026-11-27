// src/app/(storefront)/[store]/product/[productSlug]/route.ts
//
// Legacy product route (`/product/[productSlug]`) — resolves either a current
// product slug or a historical slug and issues an HTTP 301 Permanent Redirect
// to the canonical `/p/[productSlug]` URL.

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { getPreviewProductPath, getProductUrl } from "@/src/lib/site";

export async function GET(
  req: NextRequest,
  {
    params,
  }: {
    params: Promise<{ store: string; productSlug: string }>;
  },
) {
  const { store: storeSlug, productSlug } = await params;

  const store = await prisma.store.findUnique({
    where: { slug: storeSlug },
    select: { id: true, slug: true, suspendedAt: true },
  });

  if (!store || store.suspendedAt) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  let resolvedSlug: string | null = null;
  let isAdminUnlisted = false;

  const product = await prisma.product.findUnique({
    where: {
      storeId_slug: {
        storeId: store.id,
        slug: productSlug,
      },
    },
    select: { slug: true, adminUnlistedAt: true },
  });

  if (product) {
    resolvedSlug = product.slug;
    isAdminUnlisted = Boolean(product.adminUnlistedAt);
  } else {
    const history = await prisma.productSlugHistory.findUnique({
      where: {
        storeId_slug: {
          storeId: store.id,
          slug: productSlug,
        },
      },
      select: {
        product: { select: { slug: true, adminUnlistedAt: true } },
      },
    });
    resolvedSlug = history?.product?.slug ?? null;
    isAdminUnlisted = Boolean(history?.product?.adminUnlistedAt);
  }

  if (!resolvedSlug || isAdminUnlisted) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const isPreview = req.nextUrl.searchParams.get("preview") === "1";
  const targetUrl = isPreview
    ? new URL(getPreviewProductPath(store.slug, resolvedSlug), req.url)
    : getProductUrl(store.slug, resolvedSlug);

  return NextResponse.redirect(targetUrl, {
    status: 301,
    headers: {
      "Cache-Control": isPreview ? "no-store" : "public, max-age=3600",
    },
  });
}

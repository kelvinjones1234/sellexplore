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
    select: { id: true, slug: true },
  });

  if (!store) {
    return new NextResponse("Not Found", { status: 404 });
  }

  let resolvedSlug: string | null = null;

  const product = await prisma.product.findUnique({
    where: {
      storeId_slug: {
        storeId: store.id,
        slug: productSlug,
      },
    },
    select: { slug: true },
  });

  if (product) {
    resolvedSlug = product.slug;
  } else {
    const history = await prisma.productSlugHistory.findUnique({
      where: {
        storeId_slug: {
          storeId: store.id,
          slug: productSlug,
        },
      },
      select: {
        product: { select: { slug: true } },
      },
    });
    resolvedSlug = history?.product?.slug ?? null;
  }

  if (!resolvedSlug) {
    return new NextResponse("Not Found", { status: 404 });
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

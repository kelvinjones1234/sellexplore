// src/app/(storefront)/[store]/checkout/status/page.tsx
//
// Authoritative Paystack checkout return & verification page.
// Never marks an order as paid from return URL query parameters; reads and
// polls the webhook-updated order status from the database.

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { verifyScopedToken } from "@/src/lib/auth/tokens";
import {
  getCheckoutOrderStatusAction,
  getCheckoutOrderStatusByReferenceAction,
  type CheckoutOrderStatusSnapshot,
} from "@/src/actions/checkout.actions";
import { UnifiedOrderConfirmation } from "@/src/components/checkout/UnifiedOrderConfirmation";
import { resolveStoreCheckoutTheme } from "@/src/lib/checkout/resolve-store-checkout-theme";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Order Status",
  robots: NOINDEX_ROBOTS,
};

interface CheckoutStatusPageProps {
  params: Promise<{ store: string }>;
  searchParams: Promise<{
    order?: string;
    token?: string;
    reference?: string;
    trxref?: string;
    cancelled?: string;
  }>;
}

export default async function CheckoutStatusPage({
  params,
  searchParams,
}: CheckoutStatusPageProps) {
  const { store } = await params;
  const [{ order: orderId, token, reference, trxref, cancelled }, requestHeaders] =
    await Promise.all([searchParams, headers()]);

  const resolvedTheme = await resolveStoreCheckoutTheme(store, {
    previewParam: requestHeaders.get("x-draft-preview") ?? undefined,
    previewThemeIdParam: requestHeaders.get("x-preview-theme-id"),
  });

  if (!resolvedTheme) {
    notFound();
  }

  const callbackReference = (reference ?? trxref ?? "").trim() || null;

  let resolvedOrder: CheckoutOrderStatusSnapshot | null = null;
  let resolvedToken: string | null = null;

  if (orderId && token && verifyScopedToken("order-status", orderId, token)) {
    const res = await getCheckoutOrderStatusAction(store, orderId, token);
    if (res.success) {
      resolvedOrder = res.order;
      resolvedToken = token;
    }
  } else if (callbackReference) {
    const res = await getCheckoutOrderStatusByReferenceAction(
      store,
      callbackReference,
    );
    if (res.success) {
      resolvedOrder = res.order;
      resolvedToken = res.token;
    }
  }

  if (!resolvedOrder || !resolvedToken) {
    notFound();
  }

  return (
    <UnifiedOrderConfirmation
      storeSlug={resolvedTheme.store.slug}
      storeName={resolvedTheme.store.name}
      storeLogo={resolvedTheme.store.logo}
      orderId={resolvedOrder.orderId}
      token={resolvedToken}
      paystackReference={
        callbackReference || resolvedOrder.paymentReference || null
      }
      wasCancelled={cancelled === "1"}
      initialOrder={resolvedOrder}
      surfaceCopy={resolvedTheme.surfaceCopy}
    />
  );
}

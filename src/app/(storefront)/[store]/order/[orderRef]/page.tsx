// src/app/(storefront)/[store]/order/[orderRef]/page.tsx
//
// Authoritative order confirmation & retry page (`/[store]/order/[orderRef]`).
// Wrapped in the exact vendor `--co-*` brand variables and backed strictly by
// token-verified or payment-reference server state (never URL paid flags).

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  getCheckoutOrderStatusByOrderRefAction,
  getCheckoutOrderStatusByReferenceAction,
  type CheckoutOrderStatusSnapshot,
} from "@/src/actions/checkout.actions";
import { UnifiedOrderConfirmation } from "@/src/components/checkout/UnifiedOrderConfirmation";
import { resolveStoreCheckoutTheme } from "@/src/lib/checkout/resolve-store-checkout-theme";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Order Confirmation",
  robots: NOINDEX_ROBOTS,
};

interface OrderConfirmationPageProps {
  params: Promise<{ store: string; orderRef: string }>;
  searchParams: Promise<{
    token?: string;
    reference?: string;
    trxref?: string;
    cancelled?: string;
  }>;
}

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: OrderConfirmationPageProps) {
  const { store, orderRef } = await params;
  const [{ token, reference, trxref, cancelled }, requestHeaders] =
    await Promise.all([searchParams, headers()]);

  const resolvedTheme = await resolveStoreCheckoutTheme(store, {
    previewParam: requestHeaders.get("x-draft-preview") ?? undefined,
    previewThemeIdParam: requestHeaders.get("x-preview-theme-id"),
  });

  if (!resolvedTheme) {
    notFound();
  }

  const decodedOrderRef = decodeURIComponent(orderRef);
  const callbackReference = (reference ?? trxref ?? "").trim() || null;

  let resolvedOrder: CheckoutOrderStatusSnapshot | null = null;
  let resolvedToken: string | null = null;

  if (token) {
    const res = await getCheckoutOrderStatusByOrderRefAction(
      store,
      decodedOrderRef,
      token,
    );
    if (res.success) {
      resolvedOrder = res.order;
      resolvedToken = res.token;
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
  } else {
    const res = await getCheckoutOrderStatusByReferenceAction(
      store,
      decodedOrderRef,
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
    />
  );
}

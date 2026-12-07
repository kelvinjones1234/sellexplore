// src/app/(storefront)/[store]/checkout/status/page.tsx
//
// Display-only Paystack checkout return & verification page.
// Never marks an order as paid from return URL query parameters; reads and
// polls the webhook-updated order status from the database.

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { verifyScopedToken } from "@/src/lib/auth/tokens";
import {
  getCheckoutOrderStatusAction,
  getCheckoutOrderStatusByReferenceAction,
  type CheckoutOrderStatusSnapshot,
} from "@/src/actions/checkout.actions";
import CheckoutStatusClient from "./checkout-status-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment Status" };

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
  const { order: orderId, token, reference, trxref, cancelled } =
    await searchParams;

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
    <CheckoutStatusClient
      storeSlug={store}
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

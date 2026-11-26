// src/app/(storefront)/[store]/checkout/status/page.tsx
//
// Display-only checkout return & verification page.
// Never marks an order as paid from return URL query parameters; reads and
// polls the webhook-updated order status from the database.

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { verifyScopedToken } from "@/src/lib/auth/tokens";
import { getCheckoutOrderStatusAction } from "@/src/actions/checkout.actions";
import CheckoutStatusClient from "./checkout-status-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment Status" };

interface CheckoutStatusPageProps {
  params: Promise<{ store: string }>;
  searchParams: Promise<{ order?: string; token?: string; cancelled?: string }>;
}

export default async function CheckoutStatusPage({
  params,
  searchParams,
}: CheckoutStatusPageProps) {
  const { store } = await params;
  const { order: orderId, token, cancelled } = await searchParams;

  if (!orderId || !token || !verifyScopedToken("order-status", orderId, token)) {
    notFound();
  }

  const initial = await getCheckoutOrderStatusAction(store, orderId, token);
  if (!initial.success) {
    notFound();
  }

  return (
    <CheckoutStatusClient
      storeSlug={store}
      orderId={orderId}
      token={token}
      wasCancelled={cancelled === "1"}
      initialOrder={initial.order}
    />
  );
}

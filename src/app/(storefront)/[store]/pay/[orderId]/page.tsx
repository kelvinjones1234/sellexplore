// src/app/(storefront)/[store]/pay/[orderId]/page.tsx
//
// Direct payment link route (used in WhatsApp order messages and unpaid
// order links). Verifies the HMAC token, initializes a Paystack Subaccount
// Split Checkout session, and redirects to Paystack hosted checkout.

import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import { signScopedToken, verifyScopedToken } from "@/src/lib/auth/tokens";
import { retryOrderCheckoutAction } from "@/src/actions/checkout.actions";
import { buildOrderStatusUrl } from "@/src/lib/site";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";
import { AlertCircleIcon } from "@/src/components/icons";
import { CHECKOUT_FONT_FAMILY } from "@/src/components/checkout/checkout-ui-utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Payment Link",
  robots: NOINDEX_ROBOTS,
};

interface PayOrderPageProps {
  params: Promise<{ store: string; orderId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function PayOrderPage({
  params,
  searchParams,
}: PayOrderPageProps) {
  const { store, orderId } = await params;
  const { token } = await searchParams;

  if (!orderId || !token || !verifyScopedToken("order-pay", orderId, token)) {
    notFound();
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, store: { slug: store } },
    select: {
      id: true,
      paymentStatus: true,
      status: true,
      store: {
        select: {
          slug: true,
          store_name: true,
          logo: true,
          suspendedAt: true,
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  if (order.store.suspendedAt) {
    return null;
  }

  if (order.paymentStatus === "paid") {
    const statusToken = signScopedToken("order-status", order.id);
    redirect(buildOrderStatusUrl(order.store.slug, order.id, statusToken));
  }

  const session = await retryOrderCheckoutAction(store, orderId, token);
  if (session.success) {
    redirect(session.checkoutUrl);
  }

  const requestHeaders = await headers();
  const storeHomeHref =
    requestHeaders.get("x-storefront-base-path") || `/${order.store.slug}`;

  return (
    <main
      style={{ fontFamily: CHECKOUT_FONT_FAMILY }}
      className="min-h-[70dvh] bg-[var(--co-canvas,#F5F6F8)] px-4 py-10 sm:py-16 pb-[calc(2rem+env(safe-area-inset-bottom))] antialiased"
    >
      <div className="mx-auto w-full max-w-md rounded-[20px] bg-[#FFFFFF] border border-[#E5E7EB] p-6 sm:p-8 text-center">
        {order.store.logo ? (
          <img
            src={order.store.logo}
            alt={order.store.store_name}
            className="w-10 h-10 rounded-xl object-cover border border-[#E5E7EB] mx-auto mb-3"
          />
        ) : null}
        <p className="text-xs font-medium text-[#71717A] mb-4">
          {order.store.store_name}
        </p>
        <div className="w-12 h-12 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center mx-auto">
          <AlertCircleIcon className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <h1 className="mt-4 text-[18px] font-semibold tracking-[-0.025em] text-[#111827]">
          Unable to open payment link
        </h1>
        <p className="mt-1.5 text-[14px] text-[#52525B] text-pretty">
          {session.error}
        </p>
        <Link
          href={storeHomeHref}
          className="mt-6 w-full sm:w-auto inline-flex items-center justify-center h-12 px-6 rounded-xl bg-[var(--co-brand)] hover:bg-[var(--co-brand-hover)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] text-[14px] font-semibold active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2"
        >
          Visit {order.store.store_name}
        </Link>
      </div>
    </main>
  );
}

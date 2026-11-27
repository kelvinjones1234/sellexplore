// src/app/(storefront)/[store]/pay/[orderId]/page.tsx
//
// Direct payment link route (used in WhatsApp order messages and unpaid
// order links). Verifies the HMAC token, creates a Bachs Direct Charge
// Checkout Session acting as the vendor (X-Account-Id), and redirects to
// Bachs hosted checkout.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import { signScopedToken, verifyScopedToken } from "@/src/lib/auth/tokens";
import { retryOrderCheckoutAction } from "@/src/actions/checkout.actions";
import { buildOrderStatusUrl } from "@/src/lib/site";
import { AlertCircleIcon } from "@/src/components/icons";

export const dynamic = "force-dynamic";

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
      store: { select: { slug: true, store_name: true, suspendedAt: true } },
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

  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <div className="rounded-[20px] bg-white border border-[#ebebeb] p-6 sm:p-8 text-center shadow-[0_4px_6px_-1px_rgba(0,0,0,0.06)]">
        <div className="w-11 h-11 rounded-full bg-[#fef2f2] text-[#c83232] flex items-center justify-center mx-auto">
          <AlertCircleIcon className="w-5 h-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[#0f0e0d]">
          Unable to open payment link
        </h1>
        <p className="mt-1.5 text-sm text-[#6e6a68]">{session.error}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center h-10 px-5 rounded-full bg-[#BC5633] text-white text-sm font-medium hover:bg-[#A34828] active:scale-[0.96] transition-[background-color,transform]"
        >
          Visit {order.store.store_name}
        </Link>
      </div>
    </main>
  );
}

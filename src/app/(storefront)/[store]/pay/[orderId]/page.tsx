// src/app/(storefront)/[store]/pay/[orderId]/page.tsx
//
// Direct payment link route (used in WhatsApp order messages and unpaid
// order links). Verifies the HMAC token, initializes a Paystack Subaccount
// Split Checkout session, and redirects to Paystack hosted checkout.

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
    <main className="min-h-[70dvh] bg-[#f2f4f5] px-3 sm:px-4 py-8 sm:py-16 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="mx-auto w-full max-w-md rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-6 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-[#fdeeee] border border-[#f3c2be] text-[#b42318] flex items-center justify-center mx-auto">
          <AlertCircleIcon className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-[-0.02em] text-[#0f0e0d]">
          Unable to open payment link
        </h1>
        <p className="mt-1.5 text-sm text-[#787574] text-pretty">
          {session.error}
        </p>
        <Link
          href="/"
          className="mt-6 w-full sm:w-auto inline-flex items-center justify-center h-11 min-h-[44px] px-5 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-sm font-medium active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
        >
          Visit {order.store.store_name}
        </Link>
      </div>
    </main>
  );
}

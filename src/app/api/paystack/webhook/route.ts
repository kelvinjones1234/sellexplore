// src/app/api/paystack/webhook/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { verifyWebhookSignature } from "@/src/lib/paystack/paystack";
import { syncInvoiceAfterPayment } from "@/src/lib/invoices/invoice.service";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: {
    event?: string;
    data?: {
      reference?: string;
      status?: string;
      amount?: number;
      paid_at?: string | null;
      fees?: number | null;
      currency?: string;
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const payload = event.data;

  // Transfer events settle wallet withdrawals. Without this the withdrawal
  // stays "pending" forever and never hits the ledger.
  if (
    event.event === "transfer.success" ||
    event.event === "transfer.failed"
  ) {
    const reference = payload?.reference;
    if (!reference) {
      return NextResponse.json({ error: "Missing reference" }, { status: 400 });
    }

    const status = event.event === "transfer.success" ? "success" : "failed";
    const updated = await prisma.paymentTransaction.updateMany({
      where: { reference, kind: "withdrawal" },
      data: { status },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ received: true });
  }

  if (event.event !== "charge.success") {
    // Acknowledge other events (charge.failed, etc.) without processing them.
    return NextResponse.json({ received: true });
  }

  const reference = payload?.reference;
  if (!reference) {
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  const transaction = await prisma.paymentTransaction.findUnique({
    where: { reference },
    include: { order: true },
  });

  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  // Reconcile the charged amount against the expected total (the linked
  // order's server-computed total when available, else the recorded attempt).
  const expectedKobo = transaction.order
    ? Math.round(Number(transaction.order.total) * 100)
    : Math.round(Number(transaction.amount) * 100);
  const chargedKobo = Number(payload?.amount);

  if (!Number.isFinite(chargedKobo) || chargedKobo !== expectedKobo) {
    console.warn("Webhook amount mismatch", {
      reference,
      expectedKobo,
      chargedKobo,
    });
    // Do not confirm the payment — the amount does not match what was owed.
    return NextResponse.json({ received: true });
  }

  await prisma.paymentTransaction.update({
    where: { id: transaction.id },
    data: {
      status: "success",
      paidAt: new Date(),
      currency: payload?.currency ?? "NGN",
      fees: payload?.fees ? String(payload.fees / 100) : undefined,
    },
  });

  // If the order exists and isn't already marked paid, confirm it.
  if (transaction.orderId) {
    const order = await prisma.order.findUnique({
      where: { id: transaction.orderId },
      select: { paymentStatus: true },
    });
    if (order && order.paymentStatus !== "paid") {
      await prisma.order.update({
        where: { id: transaction.orderId },
        data: { paymentStatus: "paid", status: "processing" },
      });
    }

    // Keep the canonical invoice in lockstep with the confirmed payment:
    // idempotent (never duplicates the invoice), synchronizes lifecycle, and
    // delivers the buyer invoice email exactly once. A delivery hiccup here
    // must never fail the webhook, so failures are logged and swallowed.
    await syncInvoiceAfterPayment(transaction.orderId).catch((error) => {
      console.error("invoice sync after payment failed", {
        orderId: transaction.orderId,
        error,
      });
    });
  }

  return NextResponse.json({ received: true });
}
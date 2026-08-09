// src/app/api/paystack/webhook/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { verifyWebhookSignature } from "@/src/lib/paystack/paystack";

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

  if (event.event !== "charge.success") {
    // Acknowledge other events (transfer.*, etc.) without processing them.
    return NextResponse.json({ received: true });
  }

  const payload = event.data;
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
  }

  return NextResponse.json({ received: true });
}
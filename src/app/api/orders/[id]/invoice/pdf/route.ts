// src/app/api/orders/[id]/invoice/pdf/route.ts
//
// Seller-only PDF download keyed by ORDER id. Unlike the buyer-facing
// /api/invoices/[id]/pdf route, this is session-authed and calls
// ensureInvoiceForOrder — so an invoice is generated on demand even for orders
// that predate the invoice feature. The seller always gets a document, never
// an error, because the invoice is a first-class artifact of every order.

import { NextRequest, NextResponse } from "next/server";
import { requireAuthStore } from "@/src/lib/auth";
import { checkRateLimit } from "@/src/lib/auth/rate-limit";
import { prisma } from "@/src/lib/prisma";
import { generateInvoicePdf } from "@/src/lib/invoices/invoice-pdf";
import {
  ensureInvoiceForOrder,
  loadInvoiceForSeller,
} from "@/src/lib/invoices/invoice.service";

interface OrderPdfRouteProps {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: OrderPdfRouteProps) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Missing order id" }, { status: 400 });
    }

    // 1. Authorize: the session user must own the store the order belongs to.
    const auth = await requireAuthStore();
    if (!auth.success) {
      return NextResponse.json(
        {
          error:
            auth.code === "UNAUTHENTICATED" ? "Unauthorized" : auth.error,
        },
        { status: auth.code === "UNAUTHENTICATED" ? 401 : 403 },
      );
    }

    const rl = checkRateLimit("api:invoice-pdf", auth.store.id, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const order = await prisma.order.findFirst({
      where: { id, storeId: auth.store.id },
      select: { id: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // 2. Ensure the canonical invoice exists (idempotent), then load it scoped by storeId.
    const invoice = await ensureInvoiceForOrder(id);
    const data = await loadInvoiceForSeller(invoice.id, auth.store.id);
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // 3. Render and stream as an attachment.
    const pdf = await generateInvoicePdf(data);
    const safeNumber = data.number.replace(/[^\w-]/g, "");

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="invoice-${safeNumber}.pdf"`,
        "Content-Length": String(pdf.byteLength),
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error(
      "order invoice pdf generation failed",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      { error: "Failed to generate invoice PDF" },
      { status: 500 },
    );
  }
}

// src/app/api/orders/[id]/invoice/pdf/route.ts
//
// Seller-only PDF download keyed by ORDER id. Unlike the buyer-facing
// /api/invoices/[id]/pdf route, this is session-authed and calls
// ensureInvoiceForOrder — so an invoice is generated on demand even for orders
// that predate the invoice feature. The seller always gets a document, never
// an error, because the invoice is a first-class artifact of every order.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { generateInvoicePdf } from "@/src/lib/invoices/invoice-pdf";
import {
  ensureInvoiceForOrder,
  loadInvoiceData,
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
    const session = await getServerSession(authOptions);
    const ownerId = session?.user?.id;
    if (!ownerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const order = await prisma.order.findUnique({
      where: { id },
      select: {
        storeId: true,
        store: { select: { ownerId: true } },
      },
    });

    if (!order || order.store.ownerId !== ownerId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // 2. Ensure the canonical invoice exists (idempotent), then load it.
    const invoice = await ensureInvoiceForOrder(id);
    const data = await loadInvoiceData(invoice.id);

    // 3. Render and stream as an attachment.
    const pdf = await generateInvoicePdf(data);
    const safeNumber = data.number.replace(/[^\w-]/g, "");

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="invoice-${safeNumber}.pdf"`,
        "Content-Length": String(pdf.byteLength),
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (error) {
    console.error("order invoice pdf generation failed", error);
    return NextResponse.json(
      { error: "Failed to generate invoice PDF" },
      { status: 500 },
    );
  }
}

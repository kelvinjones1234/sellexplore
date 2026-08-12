// src/app/api/invoices/[id]/pdf/route.ts
//
// Buyer-facing invoice PDF download. Guest checkouts have no accounts, so the
// document is protected by the HMAC token signed into the URL (see
// src/lib/invoices/auth). Sellers may also download any of their own store's
// invoices via their session (store ownership is enforced).

import { NextRequest, NextResponse } from "next/server";
import { getAuthStoreId } from "@/src/lib/server-auth";
import { verifyInvoiceToken } from "@/src/lib/invoices/auth";
import {
  loadInvoiceData,
  loadInvoiceForSeller,
} from "@/src/lib/invoices/invoice.service";
import { generateInvoicePdf } from "@/src/lib/invoices/invoice-pdf";

interface InvoicePdfRouteProps {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: InvoicePdfRouteProps) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Missing invoice id" }, { status: 400 });
    }

    // 1. Authorize: buyer token OR a session user who owns the store.
    const token = request.nextUrl.searchParams.get("token");
    let authorized = false;

    if (token && verifyInvoiceToken(id, token)) {
      authorized = true;
    } else {
      try {
        const storeId = await getAuthStoreId();
        if (await loadInvoiceForSeller(id, storeId)) {
          authorized = true;
        }
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Load the full serialized invoice and render.
    const data = await loadInvoiceData(id);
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
    console.error("invoice pdf generation failed", error);
    return NextResponse.json(
      { error: "Failed to generate invoice PDF" },
      { status: 500 },
    );
  }
}

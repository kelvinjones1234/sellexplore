// src/app/api/invoices/[id]/pdf/route.ts
//
// Buyer-facing invoice PDF download. Guest checkouts have no accounts, so the
// document is protected by the HMAC token signed into the URL (see
// src/lib/invoices/auth). Sellers may also download any of their own store's
// invoices via their session (store ownership is enforced).

import { NextRequest, NextResponse } from "next/server";
import { getAuthStoreId } from "@/src/lib/auth";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import { verifyInvoiceToken } from "@/src/lib/invoices/auth";
import {
  loadInvoiceData,
  loadInvoiceForSeller,
} from "@/src/lib/invoices/invoice.service";
import type { InvoiceData } from "@/src/lib/invoices/invoice.types";
import { generateInvoicePdf } from "@/src/lib/invoices/invoice-pdf";

interface InvoicePdfRouteProps {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: InvoicePdfRouteProps) {
  try {
    const clientIp = getClientIp(request.headers);
    const rl = checkRateLimit("api:invoice-pdf", clientIp, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Missing invoice id" }, { status: 400 });
    }

    // 1. Authorize and load invoice once (avoiding duplicate 6-table joins on seller requests).
    const token = request.nextUrl.searchParams.get("token");
    let data: InvoiceData | null = null;

    if (token && verifyInvoiceToken(id, token)) {
      try {
        data = await loadInvoiceData(id);
      } catch (err) {
        if (err instanceof Error && err.message === "Invoice not found.") {
          return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
        }
        throw err;
      }
    } else {
      let storeId: string;
      try {
        storeId = await getAuthStoreId();
      } catch {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      data = await loadInvoiceForSeller(id, storeId);
      if (!data) {
        return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
      }
    }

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
      "invoice pdf generation failed",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      { error: "Failed to generate invoice PDF" },
      { status: 500 },
    );
  }
}

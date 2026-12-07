import type { Metadata } from "next";
import { getInvoiceDetailAction } from "@/src/actions/invoice.actions";
import type { InvoiceData } from "@/src/lib/invoices/invoice.types";
import InvoiceDetailView from "./components/invoice-detail-page";

export const metadata: Metadata = {
  title: "Invoice Details",
};

export const dynamic = "force-dynamic";

interface InvoiceDetailPageProps {
  params: Promise<{ invoiceId: string }>;
}

const InvoiceDetailPage = async ({ params }: InvoiceDetailPageProps) => {
  const { invoiceId } = await params;

  let initialInvoice: InvoiceData | null = null;
  let initialError: string | null = null;

  try {
    const res = await getInvoiceDetailAction(invoiceId);
    if (res.success) {
      initialInvoice = res.invoice;
    } else {
      initialError = res.message || "Failed to load invoice.";
    }
  } catch (err: unknown) {
    initialError =
      (err instanceof Error ? err.message : null) || "Failed to load invoice.";
  }

  return (
    <InvoiceDetailView
      invoiceId={invoiceId}
      initialInvoice={initialInvoice}
      initialError={initialError}
    />
  );
};

export default InvoiceDetailPage;

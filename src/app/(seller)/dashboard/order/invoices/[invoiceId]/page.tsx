import React from "react";
import InvoiceDetailView from "./components/InvoiceDetailPage";

interface InvoiceDetailPageProps {
  params: Promise<{ invoiceId: string }>;
}

const InvoiceDetailPage = async ({ params }: InvoiceDetailPageProps) => {
  const { invoiceId } = await params;
  return <InvoiceDetailView invoiceId={invoiceId} />;
};

export default InvoiceDetailPage;

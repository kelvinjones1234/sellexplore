import React from "react";
import Main from "./components/Main";

interface InvoiceDetailPageProps {
  params: Promise<{ invoiceId: string }>;
}

const InvoiceDetailPage = async ({ params }: InvoiceDetailPageProps) => {
  const { invoiceId } = await params;
  return <Main invoiceId={invoiceId} />;
};

export default InvoiceDetailPage;

import InvoiceDetailView from "./components/invoice-detail-page";

interface InvoiceDetailPageProps {
  params: Promise<{ invoiceId: string }>;
}

const InvoiceDetailPage = async ({ params }: InvoiceDetailPageProps) => {
  const { invoiceId } = await params;
  return <InvoiceDetailView invoiceId={invoiceId} />;
};

export default InvoiceDetailPage;

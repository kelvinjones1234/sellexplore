import OrderDetailView from "./components/order-detail-page";

interface OrderDetailPageProps {
  params: Promise<{ orderId: string }>;
}

const OrderDetailPage = async ({ params }: OrderDetailPageProps) => {
  const { orderId } = await params;
  return <OrderDetailView orderId={orderId} />;
};

export default OrderDetailPage;
import React from "react";
import OrderDetailView from "./components/OrderDetailPage";

interface OrderDetailPageProps {
  params: Promise<{ orderId: string }>;
}

const OrderDetailPage = async ({ params }: OrderDetailPageProps) => {
  const { orderId } = await params;
  return <OrderDetailView orderId={orderId} />;
};

export default OrderDetailPage;
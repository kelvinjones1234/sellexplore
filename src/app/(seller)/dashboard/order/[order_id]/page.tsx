import React from "react";
import OrderDetail from "./components/Main";

interface OrderDetailPageProps {
  params: Promise<{ order_id: string }>;
}

const OrderDetailPage = async ({ params }: OrderDetailPageProps) => {
  const { order_id } = await params;
  return <OrderDetail orderId={order_id} />;
};

export default OrderDetailPage;
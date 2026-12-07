import type { Metadata } from "next";
import { getOrderByIdAction } from "@/src/actions/order.actions";
import type { OrderDetail } from "@/src/app/(seller)/dashboard/order/order.types";
import OrderDetailView from "./components/order-detail-page";

export const metadata: Metadata = {
  title: "Order Details",
};

export const dynamic = "force-dynamic";

interface OrderDetailPageProps {
  params: Promise<{ orderId: string }>;
}

const OrderDetailPage = async ({ params }: OrderDetailPageProps) => {
  const { orderId } = await params;

  let initialOrder: OrderDetail | null = null;
  let initialError: string | null = null;

  try {
    initialOrder = await getOrderByIdAction(orderId);
  } catch (err: unknown) {
    initialError =
      (err instanceof Error ? err.message : null) ||
      "Failed to fetch order details";
  }

  return (
    <OrderDetailView
      orderId={orderId}
      initialOrder={initialOrder}
      initialError={initialError}
    />
  );
};

export default OrderDetailPage;

import { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/page-loader";
import OrdersPage from "./components/orders-page";

export const metadata: Metadata = {
  title: "Orders",
};

const OrderPage = () => {
  return (
    <Suspense fallback={<PageLoader message="Loading orders..." />}>
      <OrdersPage />
    </Suspense>
  );
};

export default OrderPage;

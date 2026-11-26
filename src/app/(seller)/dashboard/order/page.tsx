import React, { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/PageLoader";
import OrdersPage from "./components/OrdersPage";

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

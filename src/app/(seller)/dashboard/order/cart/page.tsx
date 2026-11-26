import React, { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/PageLoader";
import CartPage from "./components/CartPage";

export const metadata: Metadata = {
  title: "Carts",
};

const CartRoute = () => {
  return (
    <Suspense fallback={<PageLoader message="Loading carts..." />}>
      <CartPage />
    </Suspense>
  );
};

export default CartRoute;

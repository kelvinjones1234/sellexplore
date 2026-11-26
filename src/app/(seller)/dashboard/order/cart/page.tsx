import { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/page-loader";
import CartPage from "./components/cart-page";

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

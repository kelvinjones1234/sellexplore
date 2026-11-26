import { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/page-loader";
import CustomersPage from "./components/customers-page";

export const metadata: Metadata = {
  title: "Customers",
};

const CustomersRoute = () => {
  return (
    <Suspense fallback={<PageLoader message="Loading customers..." />}>
      <CustomersPage />
    </Suspense>
  );
};

export default CustomersRoute;

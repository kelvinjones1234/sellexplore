import React, { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/PageLoader";
import CustomersPage from "./components/CustomersPage";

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

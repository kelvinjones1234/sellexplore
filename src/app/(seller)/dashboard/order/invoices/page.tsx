import React, { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/PageLoader";
import InvoicesPage from "./components/InvoicesPage";

export const metadata: Metadata = {
  title: "Invoices",
};

const InvoicesRoute = () => {
  return (
    <Suspense fallback={<PageLoader message="Loading invoices..." />}>
      <InvoicesPage />
    </Suspense>
  );
};

export default InvoicesRoute;

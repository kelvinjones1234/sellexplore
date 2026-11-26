import { Suspense } from "react";
import type { Metadata } from "next";
import PageLoader from "@/src/components/page-loader";
import InvoicesPage from "./components/invoices-page";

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

import React from "react";
import type { Metadata } from "next";
import StoreDetailsView from "./components/StoreDetailsPage";

export const metadata: Metadata = {
  title: "Store Details",
};

const StoreDetailsPage = () => {
  return <StoreDetailsView />;
};

export default StoreDetailsPage;

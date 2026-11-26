import React from "react";
import type { Metadata } from "next";
import StoreSettingsPage from "./components/StoreSettingsPage";

export const metadata: Metadata = {
  title: "Store Settings",
};

const StoreSettingsRoute = () => {
  return <StoreSettingsPage />;
};

export default StoreSettingsRoute;

import type { Metadata } from "next";
import StoreSettingsPage from "./components/store-settings-page";

export const metadata: Metadata = {
  title: "Store Settings",
};

const StoreSettingsRoute = () => {
  return <StoreSettingsPage />;
};

export default StoreSettingsRoute;

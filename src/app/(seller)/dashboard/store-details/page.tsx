import type { Metadata } from "next";
import StoreDetailsView from "./components/store-details-page";

export const metadata: Metadata = {
  title: "Store Details",
};

const StoreDetailsPage = () => {
  return <StoreDetailsView />;
};

export default StoreDetailsPage;

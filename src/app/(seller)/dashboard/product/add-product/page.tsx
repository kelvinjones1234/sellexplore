import type { Metadata } from "next";
import AddProductForm from "./components/AddProductForm";

export const metadata: Metadata = {
  title: "Add Product",
};

const AddProductPage = () => {
  return <AddProductForm />;
};

export default AddProductPage;

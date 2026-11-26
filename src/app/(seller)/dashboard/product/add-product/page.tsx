import type { Metadata } from "next";
import AddProductForm from "./components/add-product-form";

export const metadata: Metadata = {
  title: "Add Product",
};

const AddProductPage = () => {
  return <AddProductForm />;
};

export default AddProductPage;

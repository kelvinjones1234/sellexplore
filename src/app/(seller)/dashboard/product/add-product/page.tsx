import type { Metadata } from "next";
import React from "react";
import AddProductForm from "./components/AddProductForm";

export const metadata: Metadata = {
  title: "Add Product",
};

const AddProductPage = () => {
  return <AddProductForm />;
};

export default AddProductPage;

// src/templates/default-template/shared/categoryDetailDefaults.ts
//
// Shared default content for the Category Detail page. Both the builder canvas
// (CategoryDetailCanvas) and the storefront UI (CategoryDetailUI) fall back to
// these values so the two always render identical default text and arrangement
// (mirrors shared/aboutDefaults.ts). Kept free of "use client"/"use server" so
// either environment can import it.

import type { UIProduct } from "@/src/storefront-core/storefront.types";

export interface CategoryDetailDefaultCategory {
  name: string;
  description: string;
  image: string | null;
}

export const DEFAULT_CATEGORY: CategoryDetailDefaultCategory = {
  name: "Electronics",
  description:
    "Explore our curated collection of gadgets, audio, and smart devices.",
  image:
    "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80",
};

// Five representative products. Shaped as UIProduct so both the canvas
// (CanvasCardProduct) and the storefront (ProductCardUI) can consume them.
export const DEFAULT_CATEGORY_PRODUCTS: UIProduct[] = [
  {
    id: "d1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "Electronics",
    categoryId: "default",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "d2",
    name: "Smart Fitness Tracker",
    price: 89.99,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "Electronics",
    categoryId: "default",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "d3",
    name: "Portable Bluetooth Speaker",
    price: 129,
    discount_price: 99,
    image:
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80",
    category: "Electronics",
    categoryId: "default",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "d4",
    name: "4K Action Camera",
    price: 349,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=800&q=80",
    category: "Electronics",
    categoryId: "default",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "d5",
    name: "Mechanical Keyboard",
    price: 149,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80",
    category: "Electronics",
    categoryId: "default",
    quantity: 10,
    available: true,
    incoming: null,
  },
];

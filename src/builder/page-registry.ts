// src/builder/page-registry.ts
// Single source of truth for the standard storefront pages every OS 2.0 template ships.

export interface BuilderPage {
  id: string;
  name: string;
  path: string;
}

export const PAGE_REGISTRY: BuilderPage[] = [
  { id: "home", name: "Home", path: "/" },
  { id: "about", name: "About Us", path: "/about" },
  { id: "categories-index", name: "Categories", path: "/categories" },
  { id: "category-detail", name: "Category Detail", path: "/categories/[slug]" },
  { id: "product-detail", name: "Product Detail", path: "/product/[id]" },
];
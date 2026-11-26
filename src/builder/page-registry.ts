// src/builder/page-registry.ts
// Single source of truth for the pages a storefront template ships.
// The builder canvas registry (src/templates/canvas-registry.ts) must expose the same
// page ids under `pages`, and the storefront must be able to resolve a URL to
// the saved StorePage layout by `path`.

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

export function getPageById(id: string): BuilderPage {
  return (
    PAGE_REGISTRY.find((page) => page.id === id) ??
    PAGE_REGISTRY.find((page) => page.path === "/")!
  );
}
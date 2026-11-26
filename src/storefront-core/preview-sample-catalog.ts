import type { UICategory, UIProduct } from "./storefront.types";

export const PREVIEW_SAMPLE_CATEGORIES: UICategory[] = [
  {
    id: "preview-cat-1",
    name: "Electronics",
    slug: "electronics",
    image:
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80",
  },
  {
    id: "preview-cat-2",
    name: "Apparel & Fashion",
    slug: "apparel",
    image:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80",
  },
  {
    id: "preview-cat-3",
    name: "Home & Living",
    slug: "home-living",
    image:
      "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
  },
  {
    id: "preview-cat-4",
    name: "Sports & Outdoors",
    slug: "sports",
    image:
      "https://images.unsplash.com/photo-1517649763962-0c623066013b?w=800&q=80",
  },
  {
    id: "preview-cat-5",
    name: "Beauty & Health",
    slug: "beauty",
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54c28?w=800&q=80",
  },
];

export const PREVIEW_SAMPLE_PRODUCTS: UIProduct[] = [
  {
    id: "preview-prod-1",
    slug: "premium-wireless-headphones",
    name: "Premium Wireless Headphones",
    price: 29999,
    discount_price: 24999,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "Electronics",
    categoryId: "preview-cat-1",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-2",
    slug: "minimalist-watch",
    name: "Minimalist Watch",
    price: 14500,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "Apparel & Fashion",
    categoryId: "preview-cat-2",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-3",
    slug: "smart-fitness-tracker",
    name: "Smart Fitness Tracker",
    price: 8999,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "Electronics",
    categoryId: "preview-cat-1",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-4",
    slug: "leather-crossbody-bag",
    name: "Leather Crossbody Bag",
    price: 19500,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "Apparel & Fashion",
    categoryId: "preview-cat-2",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-5",
    slug: "polarized-sunglasses",
    name: "Polarized Sunglasses",
    price: 12000,
    discount_price: 9600,
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "Apparel & Fashion",
    categoryId: "preview-cat-2",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-6",
    slug: "ceramic-table-lamp",
    name: "Ceramic Table Lamp",
    price: 6800,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80",
    category: "Home & Living",
    categoryId: "preview-cat-3",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-7",
    slug: "yoga-mat",
    name: "Yoga Mat",
    price: 4500,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=800&q=80",
    category: "Sports & Outdoors",
    categoryId: "preview-cat-4",
    quantity: 12,
    available: true,
    incoming: "all",
  },
  {
    id: "preview-prod-8",
    slug: "vitamin-c-serum",
    name: "Vitamin C Serum",
    price: 3200,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80",
    category: "Beauty & Health",
    categoryId: "preview-cat-5",
    quantity: 12,
    available: true,
    incoming: "all",
  },
];

export const PREVIEW_SAMPLE_HOT_DEALS: UIProduct[] =
  PREVIEW_SAMPLE_PRODUCTS.filter((p) => p.discount_price != null);

export const PREVIEW_SAMPLE_RECENT: UIProduct[] =
  PREVIEW_SAMPLE_PRODUCTS.slice(0, 5);

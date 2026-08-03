// Shared public-theme types for the product detail page + option modal.

export interface ProductOption {
  id: string;
  name: string;
  price: number;
  image?: string | null;
}

export interface ProductImage {
  image: string;
  is_thumbnail: boolean;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  quantity: number;
  category?: { name: string } | null;
  colors?: string[];
  length?: string;
  description?: string | null;
  images: ProductImage[];
  options: ProductOption[];
}

// The Prisma `ProductOption` stores options as string-encoded values like
// `["Red:100", "Blue:200"]`. Flatten them into UI options.
export interface RawOption {
  id: string;
  options: string[];
}

export const flattenOptions = (
  raw: RawOption[] | null | undefined,
): ProductOption[] => {
  if (!raw || raw.length === 0) return [];
  return raw.flatMap((opt) => {
    if (!Array.isArray(opt.options)) return [];
    return opt.options.map((entry) => {
      const [name, priceStr] = String(entry).split(":");
      const num = Number.parseFloat(priceStr ?? "");
      return {
        id: `${opt.id}-${name}`,
        name,
        price: Number.isFinite(num) ? num : 0,
      };
    });
  });
};

export const formatNaira = (value: number) => `₦ ${value.toLocaleString()}`;
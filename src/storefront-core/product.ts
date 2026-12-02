// Shared public-theme types for the product detail page + option modal.
// Type definitions live in shared/types.ts; this module keeps the pure
// formatting helpers that both the Canvas and Storefront rely on.

import type { ProductOption, RawOption } from "./storefront.types";

export type { Product, ProductOption, ProductImage, RawOption } from "./storefront.types";

// The Prisma `ProductOption` stores options as string-encoded values like
// `["Red:100", "Blue:200"]`. Flatten them into UI options.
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
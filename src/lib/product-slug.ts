// src/lib/product-slug.ts
// Unique, URL-safe slug generation for products. A product's public URL is
// /[store]/product/[slug] so the internal CUID never appears in a URL. Slugs
// must be unique within a store: collisions get a -2, -3 suffix.

import { slugify } from "@/src/lib/slugify";
import type { PrismaClient } from "@prisma/client";

type DbClient = Pick<PrismaClient, "product">;

/** Base slug for a product name (never empty — falls back to "product"). */
export function productBaseSlug(name: string): string {
  return slugify(name) || "product";
}

/**
 * Produce a unique slug for `name` inside `storeId`. Any product whose slug
 * matches the base is counted, so a rename can never collide either.
 */
export async function makeUniqueProductSlug(
  db: DbClient,
  storeId: string,
  name: string,
  excludeId?: string,
): Promise<string> {
  const base = productBaseSlug(name);
  const prefix = `${base}-`;

  const existing = await db.product.findMany({
    where: { storeId, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { slug: true },
  });

  const taken = new Set(existing.map((p) => p.slug));
  if (!taken.has(base)) return base;

  let counter = 2;
  while (taken.has(`${prefix}${counter}`)) counter += 1;
  return `${prefix}${counter}`;
}
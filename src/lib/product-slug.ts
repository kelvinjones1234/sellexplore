// src/lib/product-slug.ts
// Server-only unique, URL-safe slug generation and slug history synchronization
// for products. A product's public URL is /p/[slug] on the store's subdomain
// (never exposing the internal CUID). Collisions append a clean 6-char
// alphanumeric identifier instead of incremental numbers.

import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import {
  isReservedSlug,
  slugifyProduct,
  truncateSlugAtWordBoundary,
} from "@/src/lib/slugs";

type DbClient = Pick<PrismaClient, "product" | "productSlugHistory">;

const SHORT_ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/**
 * Cryptographically uniform random lowercase alphanumeric string.
 */
export function generateShortSuffix(length = 6): string {
  const alphabetLen = SHORT_ID_ALPHABET.length; // 36
  // Largest multiple of 36 < 256 is 252 (rejection-sampling avoids modulo bias)
  const maxValidByte = 252;
  let result = "";

  while (result.length < length) {
    const bytes = randomBytes(length * 2);
    for (let i = 0; i < bytes.length && result.length < length; i++) {
      const b = bytes[i];
      if (b < maxValidByte) {
        result += SHORT_ID_ALPHABET[b % alphabetLen];
      }
    }
  }

  return result;
}

/** Base slug for a product name (never empty, never reserved). */
export function productBaseSlug(name: string): string {
  return slugifyProduct(name, 65);
}

export interface MakeUniqueProductSlugOptions {
  excludeProductId?: string;
  reservedInBatch?: Set<string>;
}

/**
 * Produce a unique slug for `name` inside `storeId`, checking both live
 * `products` and `product_slug_history` (excluding `excludeProductId` so a
 * product can cleanly reclaim one of its own older slugs).
 */
export async function makeUniqueProductSlug(
  db: DbClient,
  storeId: string,
  name: string,
  options: MakeUniqueProductSlugOptions = {},
): Promise<string> {
  const { excludeProductId, reservedInBatch } = options;
  const base = productBaseSlug(name);
  const prefix = `${base}-`;

  const [liveMatches, historyMatches] = await Promise.all([
    db.product.findMany({
      where: {
        storeId,
        ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
        OR: [{ slug: base }, { slug: { startsWith: prefix } }],
      },
      select: { slug: true },
    }),
    db.productSlugHistory.findMany({
      where: {
        storeId,
        ...(excludeProductId ? { productId: { not: excludeProductId } } : {}),
        OR: [{ slug: base }, { slug: { startsWith: prefix } }],
      },
      select: { slug: true },
    }),
  ]);

  const taken = new Set<string>([
    ...liveMatches.map((p) => p.slug),
    ...historyMatches.map((h) => h.slug),
    ...(reservedInBatch ?? []),
  ]);

  if (!taken.has(base) && !isReservedSlug(base)) {
    reservedInBatch?.add(base);
    return base;
  }

  const trimmedPrefix = truncateSlugAtWordBoundary(base, 65 - 7) || "product";

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `${trimmedPrefix}-${generateShortSuffix(6)}`;
    if (!taken.has(candidate) && !isReservedSlug(candidate)) {
      reservedInBatch?.add(candidate);
      return candidate;
    }
  }

  // Extremely unlikely fallback with 8-char suffix
  const fallbackCandidate = `${trimmedPrefix}-${generateShortSuffix(8)}`;
  reservedInBatch?.add(fallbackCandidate);
  return fallbackCandidate;
}

/**
 * Record `previousSlug` in `product_slug_history` when a product is renamed,
 * and remove any stale history row matching `nextSlug` so redirects never loop.
 */
export async function syncProductSlugHistory(
  tx: DbClient,
  params: {
    storeId: string;
    productId: string;
    previousSlug: string;
    nextSlug: string;
  },
): Promise<void> {
  const { storeId, productId, previousSlug, nextSlug } = params;
  if (!previousSlug || previousSlug === nextSlug) return;

  await tx.productSlugHistory.deleteMany({
    where: { storeId, slug: nextSlug },
  });

  await tx.productSlugHistory.upsert({
    where: {
      storeId_slug: {
        storeId,
        slug: previousSlug,
      },
    },
    create: {
      storeId,
      productId,
      slug: previousSlug,
    },
    update: {
      productId,
    },
  });
}

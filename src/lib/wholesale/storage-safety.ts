// src/lib/wholesale/storage-safety.ts
// Shared-image ref-count guard for cloud storage deletion paths.
// Cloned products reuse the source Image.url without re-uploading files; any
// future or current cloud storage deletion must verify zero remaining DB Image
// rows reference a URL before removing the underlying storage object.

export interface StorageSafetyDbClient {
  image: {
    findMany(args: {
      where: {
        url?: { in: string[] };
        id?: { in: string[] } | { notIn: string[] };
        productId?: string | { in: string[] } | { notIn: string[] };
      };
      select: { url: true };
    }): Promise<Array<{ url: string }>>;
  };
}

export interface PartitionImageUrlsOptions {
  excludeImageIds?: readonly string[];
  excludeProductIds?: readonly string[];
}

export interface PartitionImageUrlsResult {
  deletableUrls: string[];
  retainedUrls: string[];
}

function normalizeCandidateUrls(urls: readonly (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      seen.add(trimmed);
    }
  }
  return [...seen];
}

/**
 * Checks which candidate image URLs are still referenced by any `Image` row in
 * the database and splits them into `deletableUrls` (0 remaining refs) vs
 * `retainedUrls` (>= 1 remaining refs).
 */
export async function partitionImageUrlsByRemainingReferences(
  db: StorageSafetyDbClient,
  candidateUrls: readonly (string | null | undefined)[],
  options: PartitionImageUrlsOptions = {},
): Promise<PartitionImageUrlsResult> {
  const uniqueUrls = normalizeCandidateUrls(candidateUrls);
  if (uniqueUrls.length === 0) {
    return { deletableUrls: [], retainedUrls: [] };
  }

  const excludeImageIds = (options.excludeImageIds ?? []).filter(
    (id) => typeof id === "string" && id.trim().length > 0,
  );
  const excludeProductIds = (options.excludeProductIds ?? []).filter(
    (id) => typeof id === "string" && id.trim().length > 0,
  );

  const remainingRows = await db.image.findMany({
    where: {
      url: { in: uniqueUrls },
      ...(excludeImageIds.length > 0 ? { id: { notIn: excludeImageIds } } : {}),
      ...(excludeProductIds.length > 0
        ? { productId: { notIn: excludeProductIds } }
        : {}),
    },
    select: { url: true },
  });

  const stillReferenced = new Set(
    remainingRows.map((row) => row.url.trim()).filter((u) => u.length > 0),
  );

  const deletableUrls: string[] = [];
  const retainedUrls: string[] = [];
  for (const url of uniqueUrls) {
    if (stillReferenced.has(url)) {
      retainedUrls.push(url);
    } else {
      deletableUrls.push(url);
    }
  }

  return { deletableUrls, retainedUrls };
}

/**
 * Returns `true` only when zero `Image` rows still reference `url`.
 */
export async function canDeleteStorageObjectUrl(
  db: StorageSafetyDbClient,
  url: string,
  options: PartitionImageUrlsOptions = {},
): Promise<boolean> {
  const { deletableUrls } = await partitionImageUrlsByRemainingReferences(
    db,
    [url],
    options,
  );
  return deletableUrls.length === 1;
}

export interface SafeDeleteStorageUrlsOptions extends PartitionImageUrlsOptions {
  deleteObject?: (url: string) => Promise<void>;
}

export interface SafeDeleteStorageUrlsResult {
  deletedUrls: string[];
  retainedUrls: string[];
  failedUrls: string[];
  skippedStorageDelete: boolean;
}

/**
 * Ref-count guarded storage cleanup helper. Guarantees that any URL still
 * referenced by another `Image` row in the database is NEVER passed to
 * `deleteObject`.
 */
export async function safeDeleteUnreferencedStorageUrls(
  db: StorageSafetyDbClient,
  candidateUrls: readonly (string | null | undefined)[],
  options: SafeDeleteStorageUrlsOptions = {},
): Promise<SafeDeleteStorageUrlsResult> {
  const { deletableUrls, retainedUrls } =
    await partitionImageUrlsByRemainingReferences(db, candidateUrls, options);

  if (!options.deleteObject || deletableUrls.length === 0) {
    return {
      deletedUrls: [],
      retainedUrls,
      failedUrls: [],
      skippedStorageDelete: !options.deleteObject,
    };
  }

  const deletedUrls: string[] = [];
  const failedUrls: string[] = [];

  for (const url of deletableUrls) {
    try {
      await options.deleteObject(url);
      deletedUrls.push(url);
    } catch (error) {
      failedUrls.push(url);
      console.error("[wholesale] storage object deletion failed", {
        url,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return {
    deletedUrls,
    retainedUrls,
    failedUrls,
    skippedStorageDelete: false,
  };
}

/**
 * Collects distinct image URLs belonging to one or more products prior to deletion.
 */
export async function collectProductImageUrls(
  db: StorageSafetyDbClient,
  productIds: readonly string[],
): Promise<string[]> {
  const cleanIds = productIds.filter(
    (id) => typeof id === "string" && id.trim().length > 0,
  );
  if (cleanIds.length === 0) return [];

  const rows = await db.image.findMany({
    where: { productId: { in: cleanIds } },
    select: { url: true },
  });
  return normalizeCandidateUrls(rows.map((r) => r.url));
}

/**
 * Collects distinct image URLs for specific Image IDs prior to deletion.
 */
export async function collectImageUrlsByIds(
  db: StorageSafetyDbClient,
  imageIds: readonly string[],
  options: { productId?: string } = {},
): Promise<string[]> {
  const cleanIds = imageIds.filter(
    (id) => typeof id === "string" && id.trim().length > 0,
  );
  if (cleanIds.length === 0) return [];

  const cleanProductId = options.productId?.trim();
  const rows = await db.image.findMany({
    where: {
      id: { in: cleanIds },
      ...(cleanProductId ? { productId: cleanProductId } : {}),
    },
    select: { url: true },
  });
  return normalizeCandidateUrls(rows.map((r) => r.url));
}

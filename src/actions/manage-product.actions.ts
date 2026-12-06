"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma"; // Adjust path to your Prisma client
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/auth";
import { invalidateProduct } from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";
import {
  makeUniqueProductSlug,
  syncProductSlugHistory,
} from "@/src/lib/product-slug";
import {
  collectImageUrlsByIds,
  collectProductImageUrls,
  safeDeleteUnreferencedStorageUrls,
} from "@/src/lib/wholesale/storage-safety";
import { doesStoreQualifyForWholesaleAutoSync } from "@/src/lib/wholesale/access";
import { scheduleWholesaleProductSync } from "@/src/lib/wholesale/sync-scheduler";

// ----------------------------------------------------------------------
// HELPER: Get Authenticated User's Store
// ----------------------------------------------------------------------

// ----------------------------------------------------------------------
// READ: Get Products (Paginated & Searchable)
// ----------------------------------------------------------------------
export async function getProductsAction(
  page: number = 1,
  searchQuery: string = "",
  itemsPerPage: number = 10,
) {
  try {
    const storeId = await getAuthStoreId();
    const safePage = Math.max(1, Math.floor(Number.isFinite(page) ? page : 1));
    const safeLimit = Math.min(
      100,
      Math.max(1, Math.floor(Number.isFinite(itemsPerPage) ? itemsPerPage : 10)),
    );
    const skip = (safePage - 1) * safeLimit;

    const whereClause: Prisma.ProductWhereInput = { storeId };

    if (searchQuery) {
      whereClause.name = {
        contains: searchQuery,
        mode: "insensitive", // Case-insensitive search
      };
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: whereClause,
        include: {
          images: true,
          options: true,
          category: true,
          sourceProduct: {
            select: {
              id: true,
              quantity: true,
              availability: true,
              allowResellerClone: true,
              adminUnlistedAt: true,
            },
          },
          sourceStore: {
            select: {
              id: true,
              store_name: true,
            },
          },
        },
        skip,
        take: safeLimit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.count({ where: whereClause }),
    ]);

    const clonedSourceStoreIds = Array.from(
      new Set(
        products
          .filter((p) => p.sourceProductId !== null || p.sourceStoreId !== null)
          .map((p) => p.sourceStoreId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    let qualifiesForAutoSync = false;
    const linkMap = new Map<
      string,
      { status: string; autoSyncStock: boolean }
    >();

    if (
      products.some(
        (p) => p.sourceProductId !== null || p.sourceStoreId !== null,
      )
    ) {
      const [autoSyncOk, links] = await Promise.all([
        doesStoreQualifyForWholesaleAutoSync(storeId),
        clonedSourceStoreIds.length > 0
          ? prisma.wholesaleResellerLink.findMany({
              where: {
                resellerStoreId: storeId,
                wholesalerStoreId: { in: clonedSourceStoreIds },
              },
              select: {
                wholesalerStoreId: true,
                status: true,
                autoSyncStock: true,
              },
            })
          : Promise.resolve([]),
      ]);
      qualifiesForAutoSync = autoSyncOk;
      for (const link of links) {
        linkMap.set(link.wholesalerStoreId, {
          status: link.status,
          autoSyncStock: link.autoSyncStock,
        });
      }
    }

    // Format Decimal & Date types to strings for the client to prevent hydration/serialization errors
    const formattedProducts = products.map((p) => {
      const { sourceProduct, sourceStore, ...rest } = p;
      const isCloned =
        rest.sourceProductId !== null || rest.sourceStoreId !== null;
      let wholesaleSyncState:
        | "synced"
        | "manual"
        | "source_out_of_stock"
        | null = null;

      if (isCloned) {
        const sourceUnavailable =
          !sourceProduct ||
          sourceProduct.adminUnlistedAt !== null ||
          !sourceProduct.allowResellerClone ||
          !sourceProduct.availability ||
          sourceProduct.quantity <= 0;

        if (sourceUnavailable) {
          wholesaleSyncState = "source_out_of_stock";
        } else {
          const link = rest.sourceStoreId
            ? linkMap.get(rest.sourceStoreId)
            : undefined;
          const isAutoSynced =
            qualifiesForAutoSync &&
            rest.syncStock &&
            link?.status === "ACTIVE" &&
            link.autoSyncStock;
          wholesaleSyncState = isAutoSynced ? "synced" : "manual";
        }
      }

      return {
        ...rest,
        price: rest.price.toString(),
        discountPrice: rest.discountPrice?.toString() || null,
        wholesalePrice: rest.wholesalePrice?.toString() || null,
        markupValueOverride: rest.markupValueOverride?.toString() || null,
        lastSyncedAt: rest.lastSyncedAt
          ? rest.lastSyncedAt.toISOString()
          : null,
        adminUnlistedAt: rest.adminUnlistedAt
          ? rest.adminUnlistedAt.toISOString()
          : null,
        adminUnlistedReason: rest.adminUnlistedReason ?? null,
        sourceStoreName: sourceStore?.store_name ?? null,
        wholesaleSyncState,
      };
    });

    return { results: formattedProducts, count: total };
  } catch (error: unknown) {
    console.error("Error fetching products:", error);
    throw new Error(errorMessage(error) || "Failed to fetch products");
  }
}

// ----------------------------------------------------------------------
// READ: Get Single Product by ID (scoped to the authenticated store)
// ----------------------------------------------------------------------
export async function getProductByIdAction(productId: string) {
  try {
    const storeId = await getAuthStoreId();

    const product = await prisma.product.findFirst({
      where: { id: productId, storeId },
      include: {
        images: { orderBy: { order: "asc" } },
        options: true,
        category: true,
        store: { select: { slug: true, store_name: true } },
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    // Format Decimal types to strings for the client to prevent hydration errors
    return {
      ...product,
      price: product.price.toString(),
      discountPrice: product.discountPrice?.toString() || null,
      wholesalePrice: product.wholesalePrice?.toString() || null,
      markupValueOverride: product.markupValueOverride?.toString() || null,
      lastSyncedAt: product.lastSyncedAt
        ? product.lastSyncedAt.toISOString()
        : null,
      adminUnlistedAt: product.adminUnlistedAt
        ? product.adminUnlistedAt.toISOString()
        : null,
      adminUnlistedReason: product.adminUnlistedReason ?? null,
      storeSlug: product.store?.slug ?? null,
      storeName: product.store?.store_name ?? null,
    };
  } catch (error: unknown) {
    console.error("Error fetching product:", error);
    throw new Error(errorMessage(error) || "Failed to fetch product");
  }
}

// ----------------------------------------------------------------------
// CREATE: Duplicate Product
// ----------------------------------------------------------------------
export async function duplicateProductAction(productId: string) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    // 1. Fetch the original product to ensure it exists and belongs to the user
    const originalProduct = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        images: true,
        options: true,
      },
    });

    if (!originalProduct || originalProduct.storeId !== storeId) {
      throw new Error("Product not found or unauthorized");
    }

    if (originalProduct.adminUnlistedAt) {
      throw new Error(
        "This product was unlisted by an administrator and cannot be duplicated.",
      );
    }

    // 2. Create the copy (duplicate gets its own unique slug)
    const duplicateSlug = await makeUniqueProductSlug(
      prisma,
      storeId,
      `${originalProduct.name} (Copy)`,
    );

    const duplicatedProduct = await prisma.product.create({
      data: {
        name: `${originalProduct.name} (Copy)`,
        slug: duplicateSlug,
        description: originalProduct.description,
        price: originalProduct.price,
        discountPrice: originalProduct.discountPrice,
        quantity: originalProduct.quantity,
        availability: originalProduct.availability,
        featured: false, // Don't automatically feature duplicated items
        allowResellerClone: originalProduct.sourceProductId
          ? false
          : originalProduct.allowResellerClone,
        extraInfo: originalProduct.extraInfo,
        storeId: originalProduct.storeId,
        categoryId: originalProduct.categoryId,

        // Copy relationships
        images: {
          create: originalProduct.images.map((img) => ({
            url: img.url,
            isThumbnail: img.isThumbnail,
            order: img.order,
          })),
        },
        options: {
          create: originalProduct.options.map((opt) => ({
            options: opt.options,
            asTemplate: opt.asTemplate,
            templateName: opt.templateName,
          })),
        },
      },
    });

    invalidateProduct(storeId, {
      productSlug: duplicateSlug,
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return { success: true, data: duplicatedProduct };
  } catch (error: unknown) {
    console.error("Error duplicating product:", error);
    throw new Error(errorMessage(error) || "Failed to duplicate product");
  }
}

// ----------------------------------------------------------------------
// DELETE: Single Product
// ----------------------------------------------------------------------
export async function deleteProductAction(productId: string) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const result = await prisma.$transaction(async (tx) => {
      // Scope the target to the user's own store.
      const scoped = await tx.product.findFirst({
        where: { id: productId, storeId },
        select: { id: true, slug: true, sourceProductId: true },
      });
      if (!scoped) {
        return {
          count: 0,
          slug: null as string | null,
          imageUrls: [] as string[],
          affectedCloneIds: [] as string[],
          wasSourceProduct: false,
        };
      }

      // Collect image URLs and dependent clone IDs before deleting, since
      // ON DELETE SET NULL clears Product.sourceProductId immediately.
      const [imageUrls, dependentClones] = await Promise.all([
        collectProductImageUrls(tx, [scoped.id]),
        scoped.sourceProductId === null
          ? tx.product.findMany({
              where: { sourceProductId: scoped.id },
              select: { id: true },
            })
          : Promise.resolve([]),
      ]);

      // Order items snapshot their price/quantity; detach them first so a
      // product that appears in past orders can still be deleted.
      await tx.orderItem.deleteMany({
        where: { productId: scoped.id },
      });

      // Images/options cascade and implicit coupon links are handled by Prisma.
      const deleted = await tx.product.deleteMany({
        where: {
          id: scoped.id,
          storeId: storeId,
        },
      });
      return {
        count: deleted.count,
        slug: scoped.slug,
        imageUrls,
        affectedCloneIds: dependentClones.map((c) => c.id),
        wasSourceProduct: scoped.sourceProductId === null,
      };
    });

    if (result.count === 0) {
      throw new Error("Product not found or unauthorized");
    }

    await safeDeleteUnreferencedStorageUrls(prisma, result.imageUrls);

    if (result.wasSourceProduct && result.affectedCloneIds.length > 0) {
      scheduleWholesaleProductSync(productId, {
        sourceDeleted: true,
        sourceStoreId: storeId,
        affectedCloneIds: result.affectedCloneIds,
        invalidationSource: "route",
      });
    }

    invalidateProduct(storeId, {
      productSlug: result.slug,
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return { success: true };
  } catch (error: unknown) {
    console.error("Error deleting product:", error);
    throw new Error(errorMessage(error) || "Failed to delete product");
  }
}

// ----------------------------------------------------------------------
// DELETE: Bulk Products
// ----------------------------------------------------------------------
export async function deleteProductsBulkAction(productIds: string[]) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const result = await prisma.$transaction(async (tx) => {
      // Scope to the user's store only (deleteMany uses the intersection).
      const scoped = await tx.product.findMany({
        where: { id: { in: productIds }, storeId },
        select: { id: true, slug: true, sourceProductId: true },
      });
      const scopedIds = scoped.map((p) => p.id);
      if (scopedIds.length === 0) {
        return {
          count: 0,
          slugs: [] as string[],
          imageUrls: [] as string[],
          affectedCloneIds: [] as string[],
          deletedSourceIds: [] as string[],
        };
      }

      const deletedSourceIds = scoped
        .filter((p) => p.sourceProductId === null)
        .map((p) => p.id);

      const [imageUrls, dependentClones] = await Promise.all([
        collectProductImageUrls(tx, scopedIds),
        deletedSourceIds.length > 0
          ? tx.product.findMany({
              where: { sourceProductId: { in: deletedSourceIds } },
              select: { id: true },
            })
          : Promise.resolve([]),
      ]);

      // Remove order items referencing these products before deletion.
      await tx.orderItem.deleteMany({
        where: { productId: { in: scopedIds } },
      });

      // Images/options cascade and implicit coupon links are handled by Prisma.
      const deleted = await tx.product.deleteMany({
        where: {
          id: { in: scopedIds },
          storeId: storeId,
        },
      });
      return {
        count: deleted.count,
        slugs: scoped.map((p) => p.slug),
        imageUrls,
        affectedCloneIds: dependentClones.map((c) => c.id),
        deletedSourceIds,
      };
    });

    if (result.count > 0) {
      await safeDeleteUnreferencedStorageUrls(prisma, result.imageUrls);

      if (result.deletedSourceIds.length > 0 && result.affectedCloneIds.length > 0) {
        scheduleWholesaleProductSync(result.deletedSourceIds[0], {
          sourceDeleted: true,
          sourceStoreId: storeId,
          affectedCloneIds: result.affectedCloneIds,
          invalidationSource: "route",
        });
      }

      invalidateProduct(storeId, {
        productSlugs: result.slugs,
        affectsExplore: true,
        source: "action",
      });
    }
    revalidatePath("/dashboard/product");
    return { success: true, deleted: result.count };
  } catch (error: unknown) {
    console.error("Error bulk deleting products:", error);
    throw new Error(errorMessage(error) || "Failed to delete products");
  }
}

// ----------------------------------------------------------------------
// UPDATE: Product via FormData
// ----------------------------------------------------------------------
export async function updateProductAction(formData: FormData) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    // 1. Extract standard fields
    const id = formData.get("id") as string;
    const name = formData.get("name") as string;
    const description = formData.get("description") as string | null;
    const price = parseFloat(formData.get("price") as string);
    const quantity = parseInt(formData.get("quantity") as string, 10);
    const availability = formData.get("availability") === "true";
    const discountPriceRaw = formData.get("discountPrice");
    const discountPrice =
      discountPriceRaw !== null && String(discountPriceRaw).trim() !== ""
        ? parseFloat(discountPriceRaw as string)
        : null;
    const extraInfo = formData.get("extraInfo") as string | null;
    const categoryId = formData.get("categoryId") as string;

    if (!Number.isFinite(price) || price < 0) {
      throw new Error("Enter a valid product price.");
    }
    if (
      discountPrice !== null &&
      (!Number.isFinite(discountPrice) || discountPrice < 0)
    ) {
      throw new Error("Enter a valid discount price.");
    }
    if (!Number.isFinite(quantity) || quantity < 0) {
      throw new Error("Enter a valid product quantity.");
    }

    let deletedImageIds: string[] = [];
    const deletedImageIdsRaw = formData.get("deletedImageIds");
    if (deletedImageIdsRaw) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(deletedImageIdsRaw as string);
      } catch {
        throw new Error("Invalid deletedImageIds payload.");
      }
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
        throw new Error("Invalid deletedImageIds payload.");
      }
      deletedImageIds = parsed.slice(0, 50);
    }

    const rawNewImageUrls = formData.getAll("newImageUrls");
    const newImageUrls: string[] = [];
    for (const rawUrl of rawNewImageUrls) {
      if (typeof rawUrl !== "string") continue;
      const trimmed = rawUrl.trim();
      if (!trimmed) continue;
      if (!/^https?:\/\//i.test(trimmed)) {
        throw new Error("Invalid image URL scheme.");
      }
      newImageUrls.push(trimmed);
    }

    const thumbnailIndexRaw = formData.get("thumbnailIndex");
    const thumbnailIndex =
      thumbnailIndexRaw !== null ? parseInt(thumbnailIndexRaw as string, 10) : null;

    // Verify ownership before update
    const existingProduct = await prisma.product.findFirst({
      where: { id, storeId },
    });

    if (!existingProduct) {
      throw new Error("Product not found or unauthorized");
    }

    if (existingProduct.adminUnlistedAt && availability) {
      throw new Error(
        "This product was unlisted by an administrator and cannot be re-published.",
      );
    }

    const effectiveAvailability = existingProduct.adminUnlistedAt
      ? false
      : availability;

    // The category must belong to this store — never trust an arbitrary id.
    if (categoryId) {
      const category = await prisma.productCategory.findFirst({
        where: { id: categoryId, storeId },
        select: { id: true },
      });
      if (!category) {
        throw new Error("Selected category is invalid.");
      }
    }

    // Run product update, slug history sync, and image mutations atomically.
    const { completeUpdatedProduct, removedImageUrls } = await prisma.$transaction(
      async (tx) => {
        let nextSlug = existingProduct.slug;
        if (existingProduct.name !== name) {
          nextSlug = await makeUniqueProductSlug(tx, storeId, name, {
            excludeProductId: id,
          });
        }

        if (nextSlug !== existingProduct.slug) {
          await syncProductSlugHistory(tx, {
            storeId,
            productId: id,
            previousSlug: existingProduct.slug,
            nextSlug,
          });
        }

        const updated = await tx.product.updateMany({
          where: { id, storeId },
          data: {
            name,
            slug: nextSlug,
            description,
            price,
            quantity,
            availability: effectiveAvailability,
            discountPrice,
            extraInfo,
            categoryId,
          },
        });
        if (updated.count === 0) {
          throw new Error("Product not found or unauthorized");
        }

        let collectedRemovedUrls: string[] = [];
        if (deletedImageIds.length > 0) {
          collectedRemovedUrls = await collectImageUrlsByIds(
            tx,
            deletedImageIds,
            { productId: id },
          );
          await tx.image.deleteMany({
            where: {
              id: { in: deletedImageIds },
              productId: id,
              product: { storeId },
            },
          });
        }

        if (newImageUrls.length > 0) {
          await tx.image.createMany({
            data: newImageUrls.map((url) => ({
              url,
              productId: id,
              isThumbnail: false,
            })),
          });
        }

        if (thumbnailIndex !== null && Number.isFinite(thumbnailIndex) && thumbnailIndex >= 0) {
          const allImages = await tx.image.findMany({
            where: { productId: id, product: { storeId } },
            orderBy: { createdAt: "asc" },
          });

          const selectedImage = allImages[thumbnailIndex];
          if (selectedImage) {
            await tx.image.updateMany({
              where: { productId: id, product: { storeId } },
              data: { isThumbnail: false },
            });

            await tx.image.updateMany({
              where: { id: selectedImage.id, productId: id, product: { storeId } },
              data: { isThumbnail: true },
            });
          }
        }

        const loaded = await tx.product.findFirst({
          where: { id, storeId },
          include: {
            images: true,
            options: true,
            category: true,
          },
        });
        return {
          completeUpdatedProduct: loaded,
          removedImageUrls: collectedRemovedUrls,
        };
      },
    );

    if (!completeUpdatedProduct) {
      throw new Error("Product not found or unauthorized");
    }

    if (removedImageUrls.length > 0) {
      await safeDeleteUnreferencedStorageUrls(prisma, removedImageUrls);
    }

    const priceChanged = Number(existingProduct.price) !== price;
    const stockOrAvailChanged =
      existingProduct.quantity !== quantity ||
      existingProduct.availability !== effectiveAvailability;

    if (
      existingProduct.sourceProductId === null &&
      (stockOrAvailChanged || priceChanged)
    ) {
      scheduleWholesaleProductSync(id, {
        includePriceSync: priceChanged,
        invalidationSource: "route",
      });
    }

    // Format decimals before returning
    const formattedResult = {
      ...completeUpdatedProduct,
      price: completeUpdatedProduct.price.toString(),
      discountPrice: completeUpdatedProduct.discountPrice?.toString() || null,
      adminUnlistedAt: completeUpdatedProduct.adminUnlistedAt
        ? completeUpdatedProduct.adminUnlistedAt.toISOString()
        : null,
      adminUnlistedReason: completeUpdatedProduct.adminUnlistedReason ?? null,
    };

    invalidateProduct(storeId, {
      productSlug: completeUpdatedProduct.slug,
      previousSlug: existingProduct.slug,
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return formattedResult;
  } catch (error: unknown) {
    console.error("Error updating product:", error);
    throw new Error(errorMessage(error) || "Failed to update product");
  }
}

// ----------------------------------------------------------------------
// PRODUCT OPTIONS (single-option edit from the product detail view)
// ----------------------------------------------------------------------

interface ProductOptionInput {
  productId: string;
  options: string[];
  templateName?: string | null;
  asTemplate?: boolean;
  note?: string | null;
}

// Reads a single option by id, scoped to the authenticated seller's store so a
// seller can never read another tenant's option.
async function getOwnedOption(optionId: string) {
  const storeId = await getAuthStoreId();
  return prisma.productOption.findFirst({
    where: {
      id: optionId,
      product: { storeId },
    },
    include: {
      product: { select: { slug: true } },
    },
  });
}

export async function createProductOptionAction(
  input: ProductOptionInput,
) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);
    const product = await prisma.product.findFirst({
      where: { id: input.productId, storeId },
      select: { id: true, slug: true },
    });
    if (!product) throw new Error("Product not found.");

    const created = await prisma.productOption.create({
      data: {
        productId: input.productId,
        options: Array.isArray(input.options) ? input.options : [],
        templateName: input.templateName || null,
        asTemplate: !!input.asTemplate,
        note: input.note || null,
      },
    });

    invalidateProduct(storeId, {
      productSlug: product.slug,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error("createProductOptionAction", error);
    return { success: false, error: errorMessage(error) };
  }
}

export async function updateProductOptionAction(
  optionId: string,
  input: ProductOptionInput,
) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);
    const owned = await getOwnedOption(optionId);
    if (!owned) throw new Error("Option not found.");

    const result = await prisma.productOption.updateMany({
      where: { id: optionId, product: { storeId } },
      data: {
        options: Array.isArray(input.options) ? input.options : [],
        templateName: input.templateName ?? owned.templateName,
        asTemplate: input.asTemplate ?? owned.asTemplate,
        note: input.note ?? owned.note,
      },
    });
    if (result.count === 0) throw new Error("Option not found.");

    const updated = await prisma.productOption.findFirst({
      where: { id: optionId, product: { storeId } },
    });

    invalidateProduct(storeId, {
      productSlug: owned.product.slug,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("updateProductOptionAction", error);
    return { success: false, error: errorMessage(error) };
  }
}

export async function deleteProductOptionAction(optionId: string) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);
    const owned = await getOwnedOption(optionId);
    if (!owned) throw new Error("Option not found.");

    const deleted = await prisma.productOption.deleteMany({
      where: { id: optionId, product: { storeId } },
    });
    if (deleted.count === 0) throw new Error("Option not found.");

    invalidateProduct(storeId, {
      productSlug: owned.product.slug,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return { success: true };
  } catch (error: unknown) {
    console.error("deleteProductOptionAction", error);
    return { success: false, error: errorMessage(error) };
  }
}

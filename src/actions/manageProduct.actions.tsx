"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma"; // Adjust path to your Prisma client
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/auth";
import { errorMessage } from "@/src/lib/error-message";
import {
  makeUniqueProductSlug,
  syncProductSlugHistory,
} from "@/src/lib/product-slug";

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
    const skip = (page - 1) * itemsPerPage;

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
        },
        skip,
        take: itemsPerPage,
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.count({ where: whereClause }),
    ]);

    // Format Decimal types to strings for the client to prevent hydration errors
    const formattedProducts = products.map((p) => ({
      ...p,
      price: p.price.toString(),
      discountPrice: p.discountPrice?.toString() || null,
    }));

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

    const result = await prisma.$transaction(async (tx) => {
      // Scope the target to the user's own store.
      const scoped = await tx.product.findFirst({
        where: { id: productId, storeId },
        select: { id: true },
      });
      if (!scoped) return { count: 0 };

      // Order items snapshot their price/quantity; detach them first so a
      // product that appears in past orders can still be deleted.
      await tx.orderItem.deleteMany({
        where: { productId: scoped.id },
      });

      // Images/options cascade and implicit coupon links are handled by Prisma.
      return tx.product.deleteMany({
        where: {
          id: scoped.id,
          storeId: storeId,
        },
      });
    });

    if (result.count === 0) {
      throw new Error("Product not found or unauthorized");
    }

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

    const result = await prisma.$transaction(async (tx) => {
      // Scope to the user's store only (deleteMany uses the intersection).
      const scoped = await tx.product.findMany({
        where: { id: { in: productIds }, storeId },
        select: { id: true },
      });
      const scopedIds = scoped.map((p) => p.id);
      if (scopedIds.length === 0) return { count: 0 };

      // Remove order items referencing these products before deletion.
      await tx.orderItem.deleteMany({
        where: { productId: { in: scopedIds } },
      });

      // Images/options cascade and implicit coupon links are handled by Prisma.
      return tx.product.deleteMany({
        where: {
          id: { in: scopedIds },
          storeId: storeId,
        },
      });
    });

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

    // 1. Extract standard fields
    const id = formData.get("id") as string;
    const name = formData.get("name") as string;
    const description = formData.get("description") as string | null;
    const price = parseFloat(formData.get("price") as string);
    const quantity = parseInt(formData.get("quantity") as string, 10);
    const availability = formData.get("availability") === "true";
    const discountPriceRaw = formData.get("discountPrice");
    const discountPrice = discountPriceRaw
      ? parseFloat(discountPriceRaw as string)
      : null;
    const extraInfo = formData.get("extraInfo") as string | null;
    const categoryId = formData.get("categoryId") as string;

    if (!Number.isFinite(price) || price < 0) {
      throw new Error("Enter a valid product price.");
    }
    if (!Number.isFinite(quantity) || quantity < 0) {
      throw new Error("Enter a valid product quantity.");
    }

    // Verify ownership before update
    const existingProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!existingProduct || existingProduct.storeId !== storeId) {
      throw new Error("Product not found or unauthorized");
    }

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

    // If the name changed, keep the public URL slug in sync and record the
    // previous slug in product_slug_history so old shared links 301-redirect.
    await prisma.$transaction(async (tx) => {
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

      // 2. Perform the database update for primitive fields
      await tx.product.update({
        where: { id },
        data: {
          name,
          slug: nextSlug,
          description,
          price,
          quantity,
          availability,
          discountPrice,
          extraInfo,
          categoryId,
        },
      });
    });

    // 3. Handle Deleted Images (if provided)
    const deletedImageIdsRaw = formData.get("deletedImageIds");
    if (deletedImageIdsRaw) {
      const deletedImageIds: string[] = JSON.parse(
        deletedImageIdsRaw as string,
      );
      if (deletedImageIds.length > 0) {
        await prisma.image.deleteMany({
          where: {
            id: { in: deletedImageIds },
            productId: id, // Safety check
          },
        });
      }
    }

    // 4. Handle New Images (using the URLs generated by your frontend /api/upload route)
    const newImageUrls = formData.getAll("newImageUrls") as string[];

    if (newImageUrls.length > 0) {
      await prisma.image.createMany({
        data: newImageUrls.map((url) => ({
          url,
          productId: id,
          isThumbnail: false, // We'll handle the actual thumbnail assignment below
        })),
      });
    }

    // 5. Handle Thumbnail Selection
    const thumbnailIndexRaw = formData.get("thumbnailIndex");
    if (thumbnailIndexRaw !== null) {
      const thumbnailIndex = parseInt(thumbnailIndexRaw as string, 10);

      // Fetch all remaining images for this product (including the ones we just added)
      const allImages = await prisma.image.findMany({
        where: { productId: id },
        orderBy: { createdAt: "asc" }, // Ensure consistent ordering to match the UI
      });

      // Ensure the index is within bounds
      if (allImages[thumbnailIndex]) {
        // First, set ALL images for this product to NOT be the thumbnail
        await prisma.image.updateMany({
          where: { productId: id },
          data: { isThumbnail: false },
        });

        // Second, set the newly selected image as the thumbnail
        await prisma.image.update({
          where: { id: allImages[thumbnailIndex].id },
          data: { isThumbnail: true },
        });
      }
    }

    // Fetch the updated complete product to return to the client
    const completeUpdatedProduct = await prisma.product.findUnique({
      where: { id },
      include: {
        images: true,
        options: true,
        category: true,
      },
    });

    // Format decimals before returning
    const formattedResult = {
      ...completeUpdatedProduct,
      price: completeUpdatedProduct!.price.toString(),
      discountPrice: completeUpdatedProduct!.discountPrice?.toString() || null,
    };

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
  });
}

export async function createProductOptionAction(
  input: ProductOptionInput,
) {
  try {
    const storeId = await getAuthStoreId();
    const product = await prisma.product.findFirst({
      where: { id: input.productId, storeId },
      select: { id: true },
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
    const owned = await getOwnedOption(optionId);
    if (!owned) throw new Error("Option not found.");

    const updated = await prisma.productOption.update({
      where: { id: optionId },
      data: {
        options: Array.isArray(input.options) ? input.options : [],
        templateName: input.templateName ?? owned.templateName,
        asTemplate: input.asTemplate ?? owned.asTemplate,
        note: input.note ?? owned.note,
      },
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
    const owned = await getOwnedOption(optionId);
    if (!owned) throw new Error("Option not found.");

    await prisma.productOption.delete({ where: { id: optionId } });

    revalidatePath("/dashboard/product");
    return { success: true };
  } catch (error: unknown) {
    console.error("deleteProductOptionAction", error);
    return { success: false, error: errorMessage(error) };
  }
}

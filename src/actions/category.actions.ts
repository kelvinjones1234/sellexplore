"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { getAuthStoreId } from "@/src/lib/auth";
import { invalidateCategories } from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";
import { slugifyCategory } from "@/src/lib/slugs";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";

// ----------------------------------------------------------------------
// HELPER: Get Authenticated User's Store
// ----------------------------------------------------------------------

// Derive a slug that is unique within a store (avoids [storeId, slug] collisions)
async function uniqueStoreSlug(storeId: string, name: string, excludeId?: string) {
  const base = slugifyCategory(name);
  let slug = base;
  let counter = 2;

  const exists = (candidate: string) =>
    prisma.productCategory.findFirst({
      where: {
        storeId,
        slug: candidate,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

  while (await exists(slug)) {
    slug = `${base}-${counter}`;
    counter++;
  }

  return slug;
}

// ----------------------------------------------------------------------
// CREATE: Create a Category
// ----------------------------------------------------------------------
export interface CreateCategoryInput {
  name: string;
  description?: string | null;
  imageUrl?: string | null;
}

export async function createCategoryAction(data: CreateCategoryInput) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const slug = await uniqueStoreSlug(storeId, data.name);

    const category = await prisma.productCategory.create({
      data: {
        name: data.name,
        slug,
        description: data.description ?? null,
        image: data.imageUrl ?? null,
        storeId,
      },
    });

    invalidateCategories(storeId, { source: "action" });
    revalidatePath("/dashboard/product/add-product");
    return { success: true as const, category };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// READ: Get All Categories (for dropdowns / forms)
// ----------------------------------------------------------------------
export async function getCategoriesAction() {
  try {
    const storeId = await getAuthStoreId();

    const categories = await prisma.productCategory.findMany({
      where: { storeId },
      orderBy: { createdAt: "desc" },
    });

    return { success: true as const, categories };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// READ: Get Categories (Paginated & Searchable, with product counts)
// ----------------------------------------------------------------------
export async function getPaginatedCategoriesAction(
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

    const whereClause: Prisma.ProductCategoryWhereInput = { storeId };

    if (searchQuery) {
      whereClause.name = {
        contains: searchQuery,
        mode: "insensitive",
      };
    }

    const [categories, total] = await Promise.all([
      prisma.productCategory.findMany({
        where: whereClause,
        include: {
          _count: {
            select: { products: true },
          },
        },
        skip,
        take: safeLimit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.count({ where: whereClause }),
    ]);

    const formattedCategories = categories.map((cat) => ({
      ...cat,
      product_count: cat._count.products,
    }));

    return { results: formattedCategories, count: total };
  } catch (error: unknown) {
    console.error("Error fetching categories:", error);
    throw new Error(errorMessage(error) || "Failed to fetch categories");
  }
}

// ----------------------------------------------------------------------
// UPDATE: Update a Category
// ----------------------------------------------------------------------
export interface UpdateCategoryInput {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
}

export async function updateCategoryAction(data: UpdateCategoryInput) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const slug = await uniqueStoreSlug(storeId, data.name, data.id);

    const updated = await prisma.productCategory.updateMany({
      where: { id: data.id, storeId },
      data: {
        name: data.name,
        slug,
        description: data.description ?? null,
        image: data.imageUrl ?? null,
      },
    });

    if (updated.count === 0) {
      throw new Error("Category not found or unauthorized");
    }

    const category = await prisma.productCategory.findFirst({
      where: { id: data.id, storeId },
    });
    if (!category) {
      throw new Error("Category not found or unauthorized");
    }

    invalidateCategories(storeId, { source: "action" });
    revalidatePath("/dashboard/product");
    return { success: true as const, category };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// DELETE: Delete a Category
// ----------------------------------------------------------------------
export async function deleteCategoryAction(id: string) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const outcome = await prisma.$transaction(async (tx) => {
      const existingCategory = await tx.productCategory.findFirst({
        where: { id, storeId },
        include: {
          _count: {
            select: { products: true },
          },
        },
      });

      if (!existingCategory) {
        return { kind: "not_found" as const };
      }

      if (existingCategory._count.products > 0) {
        return {
          kind: "has_products" as const,
          productCount: existingCategory._count.products,
        };
      }

      const deleted = await tx.productCategory.deleteMany({
        where: { id, storeId },
      });

      return deleted.count > 0
        ? { kind: "deleted" as const }
        : { kind: "not_found" as const };
    });

    if (outcome.kind === "not_found") {
      throw new Error("Category not found or unauthorized");
    }

    if (outcome.kind === "has_products") {
      return {
        success: false as const,
        error: `This category cannot be deleted because ${outcome.productCount} product(s) are still assigned to it. Reassign or delete those products first.`,
      };
    }

    invalidateCategories(storeId, { source: "action" });
    revalidatePath("/dashboard/product");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// DELETE: Bulk Delete Categories (skips categories still assigned products)
// ----------------------------------------------------------------------
export async function deleteCategoriesBulkAction(ids: string[]) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    if (!ids.length) {
      throw new Error("No categories selected");
    }

    const { skipped, deletedCount } = await prisma.$transaction(async (tx) => {
      const categories = await tx.productCategory.findMany({
        where: { id: { in: ids }, storeId },
        include: {
          _count: {
            select: { products: true },
          },
        },
      });

      const blocked = categories
        .filter((cat) => cat._count.products > 0)
        .map((cat) => ({
          id: cat.id,
          name: cat.name,
          productCount: cat._count.products,
        }));

      const deletableIds = categories
        .filter((cat) => cat._count.products === 0)
        .map((cat) => cat.id);

      let removed = 0;
      if (deletableIds.length > 0) {
        const res = await tx.productCategory.deleteMany({
          where: {
            id: { in: deletableIds },
            storeId,
          },
        });
        removed = res.count;
      }

      return { skipped: blocked, deletedCount: removed };
    });

    if (deletedCount > 0) {
      invalidateCategories(storeId, { source: "action" });
    }
    revalidatePath("/dashboard/product");
    return {
      success: true as const,
      deletedCount,
      skipped,
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

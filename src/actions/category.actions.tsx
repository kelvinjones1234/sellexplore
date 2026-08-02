"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { authOptions } from "@/src/lib/auth";

// ----------------------------------------------------------------------
// HELPER: Get Authenticated User's Store
// ----------------------------------------------------------------------
async function getAuthStoreId() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please log in.");
  }

  const userStore = await prisma.store.findFirst({
    where: { ownerId: session.user.id },
    select: { id: true },
  });

  if (!userStore) {
    throw new Error("No store found for this user.");
  }

  return userStore.id;
}

// ----------------------------------------------------------------------
// HELPER: URL-safe slug for a category name
// ----------------------------------------------------------------------
function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "category"
  );
}

// Derive a slug that is unique within a store (avoids [storeId, slug] collisions)
async function uniqueStoreSlug(storeId: string, name: string, excludeId?: string) {
  const base = slugify(name);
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

    revalidatePath("/dashboard/product/add-product");
    return { success: true as const, category };
  } catch (error: any) {
    return { success: false as const, error: error.message };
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
  } catch (error: any) {
    return { success: false as const, error: error.message };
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
    const skip = (page - 1) * itemsPerPage;

    const whereClause: any = { storeId };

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
        take: itemsPerPage,
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.count({ where: whereClause }),
    ]);

    const formattedCategories = categories.map((cat) => ({
      ...cat,
      product_count: cat._count.products,
    }));

    return { results: formattedCategories, count: total };
  } catch (error: any) {
    console.error("Error fetching categories:", error);
    throw new Error(error.message || "Failed to fetch categories");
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

    const existingCategory = await prisma.productCategory.findFirst({
      where: { id: data.id, storeId },
      select: { id: true },
    });

    if (!existingCategory) {
      throw new Error("Category not found or unauthorized");
    }

    const slug = await uniqueStoreSlug(storeId, data.name, data.id);

    const category = await prisma.productCategory.update({
      where: { id: data.id },
      data: {
        name: data.name,
        slug,
        description: data.description ?? null,
        image: data.imageUrl ?? null,
      },
    });

    revalidatePath("/dashboard/product");
    return { success: true as const, category };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

// ----------------------------------------------------------------------
// DELETE: Delete a Category
// ----------------------------------------------------------------------
export async function deleteCategoryAction(id: string) {
  try {
    const storeId = await getAuthStoreId();

    const existingCategory = await prisma.productCategory.findFirst({
      where: { id, storeId },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!existingCategory) {
      throw new Error("Category not found or unauthorized");
    }

    if (existingCategory._count.products > 0) {
      return {
        success: false as const,
        error: `This category cannot be deleted because ${existingCategory._count.products} product(s) are still assigned to it. Reassign or delete those products first.`,
      };
    }

    await prisma.productCategory.delete({ where: { id } });

    revalidatePath("/dashboard/product");
    return { success: true as const };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

// ----------------------------------------------------------------------
// DELETE: Bulk Delete Categories (skips categories still assigned products)
// ----------------------------------------------------------------------
export interface BulkDeleteResult {
  success: boolean;
  deletedCount?: number;
  skipped?: { id: string; name: string; productCount: number }[];
  error?: string;
}

export async function deleteCategoriesBulkAction(ids: string[]) {
  try {
    const storeId = await getAuthStoreId();

    if (!ids.length) {
      throw new Error("No categories selected");
    }

    const categories = await prisma.productCategory.findMany({
      where: { id: { in: ids }, storeId },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    const skipped = categories
      .filter((cat) => cat._count.products > 0)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        productCount: cat._count.products,
      }));

    const deletableIds = categories
      .filter((cat) => cat._count.products === 0)
      .map((cat) => cat.id);

    if (deletableIds.length > 0) {
      await prisma.productCategory.deleteMany({
        where: {
          id: { in: deletableIds },
          storeId,
        },
      });
    }

    revalidatePath("/dashboard/product");
    return {
      success: true as const,
      deletedCount: deletableIds.length,
      skipped,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

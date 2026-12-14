"use server";

import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/auth";
import { invalidateProduct } from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";
import { makeUniqueProductSlug } from "@/src/lib/product-slug";
import { getPlanConfig } from "@/src/lib/platform-settings";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";

// --- NEW REAL TEMPLATE ACTION ---
export async function getOptionTemplatesAction() {
  try {
    const storeId = await getAuthStoreId();

    // Find all options marked as templates for this seller's store
    const savedTemplates = await prisma.productOption.findMany({
      where: {
        asTemplate: true,
        product: {
          storeId: storeId,
        },
      },
      distinct: ['templateName'], // Prevents duplicate template names from showing up
      take: 100,
    });

    // Format them exactly as FancySelect / OptionModal expects
    const templates = savedTemplates.map((tpl) => ({
      value: tpl.id.toString(),
      label: tpl.templateName || "Unnamed Template",
      options: tpl.options || [], // e.g. ["Red:100", "Blue:200"]
    }));

    return { success: true, templates };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

interface CreateProductImageInput {
  preview?: string;
  progress?: number;
  uploadedUrl: string;
}

interface CreateProductInput {
  details: {
    name: string;
    description?: string | null;
    price: number | string;
    discountPrice?: number | string | null;
    quantity: number | string;
    availability?: boolean;
    featured?: boolean;
    hot_deal?: boolean;
    recent?: boolean;
    extraInfo?: string | null;
    category: string;
    options?: {
      options?: string[];
      as_template?: boolean;
      template_name?: string | null;
      note?: string | { note: string } | null;
    }[];
  };
  images: CreateProductImageInput[];
  thumbnailIndex?: number;
}

export async function createProductsAction(productsPayload: CreateProductInput[]) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    if (!Array.isArray(productsPayload) || productsPayload.length === 0) {
      throw new Error("No products to save.");
    }
    if (productsPayload.length > 50) {
      throw new Error("You can add up to 50 products in a single batch.");
    }

    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { plan: true },
    });
    const planConfig = await getPlanConfig(store?.plan ?? "FREE");
    if (planConfig.maxProducts !== null) {
      const existingCount = await prisma.product.count({ where: { storeId } });
      if (existingCount + productsPayload.length > planConfig.maxProducts) {
        throw new Error(
          `Your ${planConfig.displayName} plan allows up to ${planConfig.maxProducts} products. Upgrade your plan to add more.`,
        );
      }
    }

    // Validate every product server-side before writing anything.
    const categoryIds = new Set<string>();
    for (const product of productsPayload) {
      const price = Number(product?.details?.price);
      const quantity = Number(product?.details?.quantity);
      const rawDiscount = product?.details?.discountPrice;
      const hasDiscount =
        rawDiscount !== null && rawDiscount !== undefined && rawDiscount !== "";
      const discountPrice = hasDiscount ? Number(rawDiscount) : null;

      if (!Number.isFinite(price) || price < 0)
        throw new Error("Enter a valid product price.");
      if (
        discountPrice !== null &&
        (!Number.isFinite(discountPrice) || discountPrice < 0)
      )
        throw new Error("Enter a valid discount price.");
      if (!Number.isFinite(quantity) || quantity < 0)
        throw new Error("Enter a valid product quantity.");

      const categoryId = product?.details?.category as string | undefined;
      if (categoryId) categoryIds.add(categoryId);

      for (const img of product?.images ?? []) {
        if (!/^https?:\/\/.+/i.test(img.uploadedUrl ?? "")) {
          throw new Error("One or more product images are invalid.");
        }
      }
    }

    // Every referenced category must belong to this store — otherwise a seller
    // could point products at another tenant's categories.
    if (categoryIds.size > 0) {
      const owned = await prisma.productCategory.count({
        where: { id: { in: Array.from(categoryIds) }, storeId },
      });
      if (owned !== categoryIds.size) {
        throw new Error("One or more selected categories are invalid.");
      }
    }

    // Generate a unique, URL-safe slug for every product before writing.
    // The slug is what public URLs use (never the internal CUID).
    const reservedInBatch = new Set<string>();
    const slugResults: string[] = [];
    for (const product of productsPayload) {
      const slug = await makeUniqueProductSlug(
        prisma,
        storeId,
        product.details.name,
        { reservedInBatch },
      );
      slugResults.push(slug);
    }

    const createdProducts = await prisma.$transaction(
      productsPayload.map((product, idx) => {
        const { details } = product;

        return prisma.product.create({
          data: {
            name: details.name,
            slug: slugResults[idx],
            description: details.description,
            price: Number(details.price),
            discountPrice: details.discountPrice
              ? Number(details.discountPrice)
              : null,
            quantity: Number(details.quantity),
            availability: details.availability,
            featured: details.featured,
            hotDeal: details.hot_deal,
            recent: details.recent,
            extraInfo: details.extraInfo,
            storeId: storeId,
            categoryId: details.category,

            images: {
              create: product.images.map((img, idx) => {
                if (img.uploadedUrl?.startsWith("blob:")) {
                  throw new Error("Cannot save local blob URL. Ensure uploads finish.");
                }
                return {
                  url: img.uploadedUrl, 
                  isThumbnail: idx === product.thumbnailIndex,
                  order: idx,
                };
              }),
            },

            options: {
              create:
                product.details.options?.map((opt) => ({
                  // REMOVED the 'name' field completely.
                  // Now it perfectly matches your updated Prisma schema.
                  options: opt.options || [],
                  asTemplate: opt.as_template || false,
                  templateName: opt.template_name || null,
                  note:
                    typeof opt.note === "string"
                      ? opt.note
                      : opt.note?.note ?? null,
                })) || [],
            },
          },
        });
      }),
    );

    invalidateProduct(storeId, {
      productSlugs: slugResults,
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/product");
    return { success: true, count: createdProducts.length };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}
"use server";

import { prisma } from "@/src/lib/prisma";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "../lib/auth";

async function getSellerStoreId() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) throw new Error("Unauthorized");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { stores: true },
  });

  if (!user || user.stores.length === 0) {
    throw new Error("No store found for this user");
  }

  return user.stores[0].id;
}

export async function createCategoryAction(
  name: string,
  imageUrl?: string | null,
) {
  try {
    const storeId = await getSellerStoreId();

    const category = await prisma.productCategory.create({
      data: {
        name,
        storeId,
        image: imageUrl || null,
      },
    });

    revalidatePath("/dashboard/product/add-product");
    return { success: true, category };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getCategoriesAction() {
  try {
    const storeId = await getSellerStoreId();

    const categories = await prisma.productCategory.findMany({
      where: { storeId },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, categories };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- NEW REAL TEMPLATE ACTION ---
export async function getOptionTemplatesAction() {
  try {
    const storeId = await getSellerStoreId();

    // Find all options marked as templates for this seller's store
    const savedTemplates = await prisma.productOption.findMany({
      where: {
        asTemplate: true,
        product: {
          storeId: storeId,
        },
      },
      distinct: ['templateName'], // Prevents duplicate template names from showing up
    });

    // Format them exactly as FancySelect / OptionModal expects
    const templates = savedTemplates.map((tpl) => ({
      value: tpl.id.toString(),
      label: tpl.templateName || "Unnamed Template",
      options: tpl.options || [], // e.g. ["Red:100", "Blue:200"]
    }));

    return { success: true, templates };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}



export async function createProductsAction(productsPayload: any[]) {
  try {
    const storeId = await getSellerStoreId();

    const createdProducts = await prisma.$transaction(
      productsPayload.map((product) => {
        const { details, images, thumbnailIndex } = product;

        return prisma.product.create({
          data: {
            name: details.name,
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
              create: images.map((img: any, idx: number) => {
                if (img.uploadedUrl?.startsWith("blob:")) {
                  throw new Error("Cannot save local blob URL. Ensure uploads finish.");
                }
                return {
                  url: img.uploadedUrl, 
                  isThumbnail: idx === thumbnailIndex,
                  order: idx,
                };
              }),
            },

            options: {
              create:
                details.options?.map((opt: any) => ({
                  // REMOVED the 'name' field completely.
                  // Now it perfectly matches your updated Prisma schema.
                  options: opt.options || [],
                  asTemplate: opt.as_template || false,
                  templateName: opt.template_name || null,
                })) || [],
            },
          },
        });
      }),
    );

    revalidatePath("/dashboard/product/add-product");
    return { success: true, count: createdProducts.length };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
"use server";

import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/server-auth";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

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



export async function createProductsAction(productsPayload: any[]) {
  try {
    const storeId = await getAuthStoreId();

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

    revalidatePath("/dashboard/product");
    return { success: true, count: createdProducts.length };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}
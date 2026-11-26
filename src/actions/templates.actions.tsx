"use server";

import { prisma } from "@/src/lib/prisma";
import { isRegisteredTemplate } from "@/src/templates/manifests";

export async function getActiveTemplatesAction() {
  try {
    const templates = await prisma.template.findMany({
      where: {
        isActive: true,
      },
      include: {
        // Now Prisma knows 'category' is a relation!
        category: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const formattedTemplates = templates
      .filter((template) => isRegisteredTemplate(template.slug))
      .map((template) => ({
        id: template.id,
        name: template.name,
        slug: template.slug,
        // Safely access the name, fallback to "Uncategorized"
        category: template.category?.name || "Uncategorized",
        thumbnail: template.thumbnail || "",
        isPro: template.isPro,
        isNew: template.isNew,
      }));

    return { success: true, data: formattedTemplates };
  } catch (error) {
    console.error("Error fetching templates:", error);
    return { success: false, data: [], error: "Failed to load templates" };
  }
}

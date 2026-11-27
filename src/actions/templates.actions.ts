"use server";

import { getCachedPlatformTemplates } from "@/src/lib/cache/queries";

export async function getActiveTemplatesAction() {
  try {
    const formattedTemplates = await getCachedPlatformTemplates();
    return { success: true, data: formattedTemplates };
  } catch (error) {
    console.error("Error fetching templates:", error);
    return { success: false, data: [], error: "Failed to load templates" };
  }
}

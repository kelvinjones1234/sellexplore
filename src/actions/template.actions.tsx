"use server";

import { prisma } from "@/src/lib/prisma";
import { requireAuthUserId } from "@/src/lib/server-auth";

// ─── 1. SAVE STORE CONFIGURATION (Seller saving their design) ───
export async function saveTemplateConfiguration(
  templateSlug: string,
  route: string,
  pageName: string,
  layoutPayloadStr: string,
  globalThemePayloadStr: string,
) {
  try {
    // 1. Authenticate using NextAuth v4 securely on the server
    const auth = await requireAuthUserId();
    if (!auth.ok) {
      return { success: false, message: auth.message };
    }

    // 2. Find the actual Store belonging to this user
    const userStore = await prisma.store.findFirst({
      where: { ownerId: auth.userId },
    });

    if (!userStore) {
      return {
        success: false,
        message: "You must create a store before saving a design!",
      };
    }

    const realStoreId = userStore.id;

    const layoutPayload = JSON.parse(layoutPayloadStr);
    const globalThemePayload = JSON.parse(globalThemePayloadStr);

    // 3. Upsert the Store Configuration to save the global theme & link the template used
    const storeConfig = await prisma.storeConfiguration.upsert({
      where: { storeId: realStoreId },
      update: {
        globalTheme: globalThemePayload,
        templateId: templateSlug, // Save the template slug (registry key) they started from
      },
      create: {
        storeId: realStoreId,
        globalTheme: globalThemePayload,
        templateId: templateSlug,
      },
    });

    // 4. Upsert the specific Store Page layout for this route
    await prisma.storePage.upsert({
      where: {
        storeConfigurationId_route: {
          storeConfigurationId: storeConfig.id,
          route: route,
        },
      },
      update: {
        layout: layoutPayload,
        name: pageName,
      },
      create: {
        storeConfigurationId: storeConfig.id,
        route: route,
        name: pageName,
        layout: layoutPayload,
      },
    });

    return { success: true, message: "Store design saved successfully!" };
  } catch (error) {
    console.error(
      "[saveTemplateConfiguration] Database Error Saving Store Design:",
      error,
    );
    return { success: false, message: "Failed to save store design." };
  }
}

// ─── 2. FETCH STORE DESIGN (For rendering the live store or builder) ───
export async function getStoreDesign(storeId: string, route: string = "/") {
  try {
    // Fetch the store configuration and include ONLY the requested page route
    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: storeId },
      include: {
        pages: {
          where: { route: route },
          take: 1,
        },
      },
    });

    // If no config exists yet, return nulls safely
    if (!storeConfig) {
      return { theme: null, layout: null };
    }

    return {
      theme: storeConfig.globalTheme,
      layout: storeConfig.pages[0]?.layout || null,
      templateId: storeConfig.templateId,
    };
  } catch (error) {
    console.error("[getStoreDesign] Failed to fetch store design:", error);
    return { theme: null, layout: null };
  }
}

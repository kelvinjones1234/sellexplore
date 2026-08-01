"use server";

import { prisma } from "@/src/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "../lib/auth";

// ─── 1. SAVE STORE CONFIGURATION (Seller saving their design) ───
export async function saveTemplateConfiguration(
  templateIdFromUrl: string,
  route: string,
  pageName: string,
  layoutPayloadStr: string,
  globalThemePayloadStr: string,
) {
  try {
    console.log("[saveTemplateConfiguration] Called with:", {
      templateIdFromUrl,
      route,
      pageName,
    });

    // 1. Authenticate using NextAuth v4 securely on the server
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      console.log(
        "[saveTemplateConfiguration] Unauthorized - no session/user.id",
      );
      return { success: false, message: "Unauthorized. Please log in." };
    }

    console.log(
      "[saveTemplateConfiguration] Authenticated userId:",
      session.user.id,
    );

    // 2. Find the actual Store belonging to this user
    const userStore = await prisma.store.findFirst({
      where: { ownerId: session.user.id },
    });

    if (!userStore) {
      console.log(
        "[saveTemplateConfiguration] No store found for userId:",
        session.user.id,
      );
      return {
        success: false,
        message: "You must create a store before saving a design!",
      };
    }

    const realStoreId = userStore.id;
    console.log("[saveTemplateConfiguration] Resolved storeId:", realStoreId);

    const layoutPayload = JSON.parse(layoutPayloadStr);
    const globalThemePayload = JSON.parse(globalThemePayloadStr);

    console.log(
      "[saveTemplateConfiguration] layoutPayload:",
      JSON.stringify(layoutPayload, null, 2),
    );
    console.log(
      "[saveTemplateConfiguration] globalThemePayload:",
      JSON.stringify(globalThemePayload, null, 2),
    );

    // 3. Upsert the Store Configuration to save the global theme & link the template used
    const storeConfig = await prisma.storeConfiguration.upsert({
      where: { storeId: realStoreId },
      update: {
        globalTheme: globalThemePayload,
        templateId: templateIdFromUrl, // Save the template blueprint they started from
      },
      create: {
        storeId: realStoreId,
        globalTheme: globalThemePayload,
        templateId: templateIdFromUrl,
      },
    });

    console.log(
      "[saveTemplateConfiguration] storeConfiguration upserted, id:",
      storeConfig.id,
    );

    // 4. Upsert the specific Store Page layout for this route
    const storePage = await prisma.storePage.upsert({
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

    console.log(
      "[saveTemplateConfiguration] storePage upserted, id:",
      storePage.id,
      "route:",
      storePage.route,
    );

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
    console.log(
      "[getStoreDesign] Called with storeId:",
      storeId,
      "route:",
      route,
    );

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
      console.log(
        "[getStoreDesign] No storeConfiguration found for storeId:",
        storeId,
      );
      return { theme: null, layout: null };
    }

    console.log("[getStoreDesign] storeConfiguration.id:", storeConfig.id);
    console.log("[getStoreDesign] templateId:", storeConfig.templateId);
    console.log(
      "[getStoreDesign] globalTheme:",
      JSON.stringify(storeConfig.globalTheme, null, 2),
    );
    console.log(
      "[getStoreDesign] pages matched for route:",
      storeConfig.pages.length,
    );
    console.log(
      "[getStoreDesign] layout returned:",
      JSON.stringify(storeConfig.pages[0]?.layout, null, 2),
    );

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

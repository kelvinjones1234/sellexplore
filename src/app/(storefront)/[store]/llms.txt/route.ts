// src/app/(storefront)/[store]/llms.txt/route.ts
//
// Storefront-level AI agent context map served at both `/{storeSlug}/llms.txt`
// (apex path) and `https://{storeSlug}.{domain}/llms.txt` (via proxy rewrite).
// Returns 404 for inactive, suspended, maintenance-mode, or empty stores.

import { prisma } from "@/src/lib/prisma";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import {
  buildStoreLlmsTxt,
  LLMS_CACHE_CONTROL,
  LLMS_CONTENT_TYPE,
  LLMS_STORE_MAX_PRODUCTS,
} from "@/src/lib/seo/llms";

export const revalidate = 3600;

interface StoreLlmsRouteContext {
  params: Promise<{ store: string }>;
}

function notFoundResponse(): Response {
  return new Response("Store catalog not found.", {
    status: 404,
    headers: {
      "Content-Type": LLMS_CONTENT_TYPE,
      "Cache-Control": "no-store",
    },
  });
}

function extractWhatsappNumber(
  phone: string | null,
  socialLinks: unknown,
): string | null {
  if (socialLinks && typeof socialLinks === "object" && !Array.isArray(socialLinks)) {
    const raw = (socialLinks as Record<string, unknown>).whatsapp;
    if (typeof raw === "string" && raw.trim().length > 0) {
      return raw.trim();
    }
  }
  return phone && phone.trim().length > 0 ? phone.trim() : null;
}

export async function GET(
  _request: Request,
  context: StoreLlmsRouteContext,
): Promise<Response> {
  const { store: rawSlug } = await context.params;
  const slug = rawSlug.trim().toLowerCase();
  if (!slug) {
    return notFoundResponse();
  }

  try {
    const [store, platformSettings] = await Promise.all([
      prisma.store.findUnique({
        where: { slug },
        select: {
          id: true,
          slug: true,
          store_name: true,
          description: true,
          about: true,
          location: true,
          address: true,
          phone: true,
          socialLinks: true,
          maintenanceMode: true,
          suspendedAt: true,
          niche: { select: { name: true } },
          paystackSubaccount: {
            select: {
              subaccountCode: true,
              isActive: true,
            },
          },
          products: {
            where: {
              availability: true,
              adminUnlistedAt: null,
              quantity: { gt: 0 },
            },
            orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
            take: LLMS_STORE_MAX_PRODUCTS,
            select: {
              slug: true,
              name: true,
              price: true,
              discountPrice: true,
              quantity: true,
              category: { select: { name: true } },
            },
          },
        },
      }),
      getPlatformSettings(),
    ]);

    if (
      !store ||
      store.suspendedAt !== null ||
      store.maintenanceMode ||
      store.products.length === 0
    ) {
      return notFoundResponse();
    }

    const checkoutMethods: string[] = [];
    if (
      platformSettings.enablePaystackCheckout &&
      store.paystackSubaccount?.isActive &&
      store.paystackSubaccount.subaccountCode
    ) {
      checkoutMethods.push("Online Checkout (Paystack - Card, Bank Transfer, USSD)");
    }
    if (
      platformSettings.enableWhatsappCheckout &&
      extractWhatsappNumber(store.phone, store.socialLinks)
    ) {
      checkoutMethods.push("WhatsApp Direct Ordering");
    }

    const body = buildStoreLlmsTxt({
      store: {
        slug: store.slug,
        name: store.store_name,
        bio: store.description || store.about,
        location: store.location,
        address: store.address,
        nicheName: store.niche?.name ?? null,
      },
      checkoutMethods,
      products: store.products.map((p) => ({
        slug: p.slug,
        name: p.name,
        price: Number(p.price),
        discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
        categoryName: p.category?.name ?? null,
        quantity: p.quantity,
      })),
    });

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": LLMS_CONTENT_TYPE,
        "Cache-Control": LLMS_CACHE_CONTROL,
      },
    });
  } catch (error) {
    console.error(`Failed to generate /${slug}/llms.txt:`, error);
    return notFoundResponse();
  }
}

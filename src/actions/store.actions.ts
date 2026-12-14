"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { getAuthUserId, isUserEmailVerified } from "@/src/lib/auth";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import { invalidateStoreShell } from "@/src/lib/cache/invalidate";
import { sendWelcomeEmailOnce } from "@/src/lib/email/verification";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import { slugify, validateStoreSlug } from "@/src/lib/slugs";
import { validateNigerianWhatsApp } from "@/src/lib/whatsapp";

export interface CreateStoreInput {
  storeName: string;
  slug?: string;
  description?: string;
  nicheId: string;
  location: string;
  whatsapp?: string;
}

export interface CreateStoreFieldErrors {
  storeName?: string;
  slug?: string;
  nicheId?: string;
  location?: string;
  whatsapp?: string;
}

export interface CreateStoreResult {
  success: boolean;
  message: string;
  fieldErrors?: CreateStoreFieldErrors;
  alreadyExisted?: boolean;
  store?: {
    id: string;
    store_name: string;
    slug: string;
  };
}

export interface CheckStoreSlugResult {
  available: boolean;
  normalizedSlug: string;
  reason?: string;
}

const createStoreSchema = z.object({
  storeName: z
    .string()
    .trim()
    .min(2, "Store name must be at least 2 characters long.")
    .max(80, "Store name must be 80 characters or fewer."),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional(),
  nicheId: z.string().trim().min(1, "Please select a business niche."),
  location: z
    .string()
    .trim()
    .min(1, "Please select a location.")
    .max(100, "Location is too long."),
  whatsapp: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined))
    .superRefine((val, ctx) => {
      if (!val) return;
      const check = validateNigerianWhatsApp(val);
      if (!check.valid) {
        ctx.addIssue({ code: "custom", message: check.error });
      }
    })
    .transform((val) => {
      if (!val) return undefined;
      const check = validateNigerianWhatsApp(val);
      return check.valid ? check.normalized : undefined;
    }),
});

export async function checkStoreSlugAction(
  rawInput: string,
): Promise<CheckStoreSlugResult> {
  try {
    const ownerId = await getAuthUserId();
    const raw = typeof rawInput === "string" ? rawInput : "";
    const normalizedPreview = slugify(raw, { maxLength: 63, fallback: "" });

    const platformSettings = await getPlatformSettings();
    const slugValidation = validateStoreSlug(
      raw,
      platformSettings.reservedSlugs,
    );

    if (!slugValidation.valid) {
      return {
        available: false,
        normalizedSlug: normalizedPreview,
        reason: slugValidation.error,
      };
    }

    const existing = await prisma.store.findUnique({
      where: { slug: slugValidation.slug },
      select: { id: true, ownerId: true },
    });

    if (existing && existing.ownerId !== ownerId) {
      return {
        available: false,
        normalizedSlug: slugValidation.slug,
        reason: "That store link is already taken.",
      };
    }

    return {
      available: true,
      normalizedSlug: slugValidation.slug,
    };
  } catch (error) {
    console.error(
      "[CHECK_STORE_SLUG_ERROR]",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      available: false,
      normalizedSlug: "",
      reason: "Unable to check store link availability right now.",
    };
  }
}

export async function createStoreAction(
  input: CreateStoreInput,
): Promise<CreateStoreResult> {
  let ownerId: string | null = null;
  try {
    ownerId = await getAuthUserId();

    const emailVerified = await isUserEmailVerified(ownerId);
    if (!emailVerified) {
      return {
        success: false,
        message: "Please verify your email address before setting up your store.",
      };
    }

    const parsed = createStoreSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: CreateStoreFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          (key === "storeName" ||
            key === "slug" ||
            key === "nicheId" ||
            key === "location" ||
            key === "whatsapp") &&
          !fieldErrors[key]
        ) {
          fieldErrors[key] = issue.message;
        }
      }
      const firstMessage =
        parsed.error.issues[0]?.message ?? "Please check the form fields.";
      return {
        success: false,
        message: firstMessage,
        fieldErrors,
      };
    }

    const data = parsed.data;
    const platformSettings = await getPlatformSettings();
    const slugValidation = validateStoreSlug(
      data.slug || data.storeName,
      platformSettings.reservedSlugs,
    );
    if (!slugValidation.valid) {
      return {
        success: false,
        message: slugValidation.error,
        fieldErrors: {
          slug: slugValidation.error,
          ...(!data.slug ? { storeName: slugValidation.error } : {}),
        },
      };
    }
    const normalizedSlug = slugValidation.slug;
    const currentOwnerId = ownerId;

    // Run idempotency + uniqueness checks + store creation inside a single
    // transaction guarded by an owner advisory lock to eliminate TOCTOU races.
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${currentOwnerId}))`;

      const existingUserStore = await tx.store.findUnique({
        where: { ownerId: currentOwnerId },
        select: { id: true, store_name: true, slug: true },
      });

      if (existingUserStore) {
        return {
          ok: true as const,
          alreadyExisted: true as const,
          store: existingUserStore,
          owner: null,
        };
      }

      const [existingStore, nicheExists] = await Promise.all([
        tx.store.findUnique({
          where: { slug: normalizedSlug },
          select: { id: true },
        }),
        tx.niche.findUnique({
          where: { id: data.nicheId },
          select: { id: true },
        }),
      ]);

      if (existingStore) {
        return {
          ok: false as const,
          message: "That store link was just taken. Please choose another.",
          fieldErrors: {
            slug: "That store link was just taken. Please choose another.",
          } satisfies CreateStoreFieldErrors,
        };
      }

      if (!nicheExists) {
        return {
          ok: false as const,
          message: "Selected business niche is invalid.",
          fieldErrors: {
            nicheId: "Please select a valid business niche.",
          } satisfies CreateStoreFieldErrors,
        };
      }

      const created = await tx.store.create({
        data: {
          store_name: data.storeName,
          slug: normalizedSlug,
          description: data.description || null,
          nicheId: data.nicheId,
          location: data.location,
          phone: data.whatsapp ?? null,
          socialLinks: data.whatsapp ? { whatsapp: data.whatsapp } : {},
          ownerId: currentOwnerId,
          setupProgress: {
            create: {
              email_verified: true,
            },
          },
        },
        select: {
          id: true,
          store_name: true,
          slug: true,
          owner: {
            select: { email: true, name: true },
          },
        },
      });

      return {
        ok: true as const,
        alreadyExisted: false as const,
        store: {
          id: created.id,
          store_name: created.store_name,
          slug: created.slug,
        },
        owner: created.owner,
      };
    });

    if (!txResult.ok) {
      return {
        success: false,
        message: txResult.message,
        fieldErrors: txResult.fieldErrors,
      };
    }

    const store = txResult.store;

    invalidateUserAuthCache(currentOwnerId);
    if (!txResult.alreadyExisted) {
      invalidateStoreShell(store.id, store.slug, {
        affectsExplore: true,
        source: "action",
      });

      // Fire welcome email non-blockingly after DB commit; never fail onboarding.
      if (txResult.owner?.email) {
        void sendWelcomeEmailOnce({
          userId: currentOwnerId,
          email: txResult.owner.email,
          recipientName: txResult.owner.name,
          storeName: store.store_name,
          source: "store_created",
        });
      }
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/get-started");

    return {
      success: true,
      alreadyExisted: txResult.alreadyExisted,
      message: txResult.alreadyExisted
        ? "Your store is already set up."
        : "Store created successfully!",
      store,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = error.meta?.target;
      const isOwnerConflict =
        (Array.isArray(target) && target.includes("ownerId")) ||
        (typeof target === "string" && target.includes("ownerId"));

      if (isOwnerConflict && ownerId) {
        const existing = await prisma.store.findUnique({
          where: { ownerId },
          select: { id: true, store_name: true, slug: true },
        });
        if (existing) {
          invalidateUserAuthCache(ownerId);
          return {
            success: true,
            alreadyExisted: true,
            message: "Your store is already set up.",
            store: existing,
          };
        }
        return {
          success: false,
          message:
            "You already have a store. Each user can only create one store.",
        };
      }

      return {
        success: false,
        message: "That store link was just taken. Please choose another.",
        fieldErrors: {
          slug: "That store link was just taken. Please choose another.",
        },
      };
    }
    console.error(
      "[CREATE_STORE_ERROR]",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      message:
        "Something went wrong while creating your store. Please try again.",
    };
  }
}
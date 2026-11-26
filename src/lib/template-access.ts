// src/lib/template-access.ts
import { prisma } from "@/src/lib/prisma";
import { isRegisteredTemplate } from "@/src/templates/manifests";

export interface TemplateAccessResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Checks whether a store is permitted to activate or switch to a template.
 * Combines code registration, DB active status, and future plan/entitlement
 * gating (e.g., `dbTemplate.isPro`) in one place.
 */
export async function canStoreUseTemplate(
  _storeId: string,
  templateSlug: string,
): Promise<TemplateAccessResult> {
  if (!isRegisteredTemplate(templateSlug)) {
    return { allowed: false, reason: "Template is not registered." };
  }

  const dbTemplate = await prisma.template.findUnique({
    where: { slug: templateSlug },
    select: { isActive: true, isPro: true },
  });

  if (dbTemplate && !dbTemplate.isActive) {
    return { allowed: false, reason: "This template is currently inactive." };
  }

  // Entitlement hook: when subscription plans ship, check `dbTemplate?.isPro`
  // against the store owner's plan here.
  void dbTemplate?.isPro;

  return { allowed: true };
}

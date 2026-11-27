// src/lib/template-access.ts
import { getCachedPlatformTemplates } from "@/src/lib/cache/queries";
import { prisma } from "@/src/lib/prisma";
import { isRegisteredTemplate } from "@/src/templates/manifests";

export interface TemplateAccessResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Checks whether a store is permitted to activate or switch to a template.
 * Uses the cached active platform templates list before hitting Prisma directly
 * for inactive checks.
 */
export async function canStoreUseTemplate(
  _storeId: string,
  templateSlug: string,
): Promise<TemplateAccessResult> {
  if (!isRegisteredTemplate(templateSlug)) {
    return { allowed: false, reason: "Template is not registered." };
  }

  const activeTemplates = await getCachedPlatformTemplates();
  const activeMatch = activeTemplates.find((t) => t.slug === templateSlug);
  if (activeMatch) {
    void activeMatch.isPro;
    return { allowed: true };
  }

  // If missing from active templates, check whether a DB row explicitly marks it inactive.
  const dbTemplate = await prisma.template.findUnique({
    where: { slug: templateSlug },
    select: { isActive: true, isPro: true },
  });

  if (dbTemplate && !dbTemplate.isActive) {
    return { allowed: false, reason: "This template is currently inactive." };
  }

  void dbTemplate?.isPro;
  return { allowed: true };
}

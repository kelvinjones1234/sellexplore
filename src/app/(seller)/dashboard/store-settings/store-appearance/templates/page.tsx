import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { hasActiveProTemplatePlan } from "@/src/lib/template-access";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import TemplateGallery from "./components/template-gallery";

interface StoreTemplateAccessInfo {
  activeTemplateKey: string | null;
  hasProAccess: boolean;
}

async function getStoreTemplateAccessInfo(): Promise<StoreTemplateAccessInfo> {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  try {
    const store = session.user.storeId
      ? await prisma.store.findFirst({
          where: { id: session.user.storeId, ownerId: session.user.id },
          select: {
            plan: true,
            planStatus: true,
            planExpiresAt: true,
            configuration: {
              select: { templateId: true, draftTemplateId: true },
            },
          },
        })
      : await prisma.store.findFirst({
          where: { ownerId: session.user.id },
          select: {
            plan: true,
            planStatus: true,
            planExpiresAt: true,
            configuration: {
              select: { templateId: true, draftTemplateId: true },
            },
          },
        });

    if (!store) {
      return { activeTemplateKey: null, hasProAccess: false };
    }

    return {
      activeTemplateKey:
        store.configuration?.draftTemplateId ??
        store.configuration?.templateId ??
        null,
      hasProAccess: hasActiveProTemplatePlan({
        plan: store.plan as StorePlanValue,
        planStatus: store.planStatus,
        planExpiresAt: store.planExpiresAt,
      }),
    };
  } catch (error) {
    console.error("Failed to resolve active store template:", error);
    return { activeTemplateKey: null, hasProAccess: false };
  }
}

export default async function TemplatesPage() {
  const [response, accessInfo] = await Promise.all([
    getActiveTemplatesAction(),
    getStoreTemplateAccessInfo(),
  ]);

  const templates = response.success ? response.data : [];
  const initialError = response.success
    ? null
    : response.error || "Failed to load templates.";

  return (
    <TemplateGallery
      initialTemplates={templates}
      initialError={initialError}
      activeTemplateKey={accessInfo.activeTemplateKey}
      storeHasProAccess={accessInfo.hasProAccess}
    />
  );
}

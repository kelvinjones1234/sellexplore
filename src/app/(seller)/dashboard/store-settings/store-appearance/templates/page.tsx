import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import TemplateGallery from "./components/template-gallery";

async function getActiveTemplateKey(): Promise<string | null> {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  try {
    const store = session.user.storeId
      ? await prisma.store.findFirst({
          where: { id: session.user.storeId, ownerId: session.user.id },
          select: {
            configuration: {
              select: { templateId: true, draftTemplateId: true },
            },
          },
        })
      : await prisma.store.findFirst({
          where: { ownerId: session.user.id },
          select: {
            configuration: {
              select: { templateId: true, draftTemplateId: true },
            },
          },
        });

    return (
      store?.configuration?.draftTemplateId ??
      store?.configuration?.templateId ??
      null
    );
  } catch (error) {
    console.error("Failed to resolve active store template:", error);
    return null;
  }
}

export default async function TemplatesPage() {
  const [response, activeTemplateKey] = await Promise.all([
    getActiveTemplatesAction(),
    getActiveTemplateKey(),
  ]);

  const templates = response.success ? response.data : [];
  const initialError = response.success
    ? null
    : response.error || "Failed to load templates.";

  return (
    <TemplateGallery
      initialTemplates={templates}
      initialError={initialError}
      activeTemplateKey={activeTemplateKey}
    />
  );
}

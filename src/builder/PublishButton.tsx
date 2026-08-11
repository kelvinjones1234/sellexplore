"use client";

import { useState } from "react";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { saveTemplateConfiguration } from "@/src/actions/template.actions";
import { SaveIcon } from "@/src/components/icons";
import { sanitizePayload } from "./utils/Sanitize";

interface PublishButtonProps { 
  storeId: string;
  templateId?: string;
}

export default function PublishButton({ storeId, templateId }: PublishButtonProps) {
  const [isPublishing, setIsPublishing] = useState(false);

  const handlePublish = async () => {
    setIsPublishing(true);

    try {
      const rawState = useBuilderStore.getState();
      const cleanState = JSON.parse(JSON.stringify(rawState));

      // 1. Extract the theme payload
      const themePayload = cleanState.globalBrand;

      // 2. Delete temporary UI states
      delete cleanState.selectedBlockId;
      delete cleanState.selectedSectionId;
      delete cleanState.isEditingText;
      delete cleanState.activeSnapLines;

      // 3. Delete globalBrand from layout so it isn't duplicated
      delete cleanState.globalBrand;

      // 4. Sanitize
      const sanitizedLayout = sanitizePayload(cleanState);
      const sanitizedTheme = sanitizePayload(themePayload);

      // 5. Send to server
      await saveTemplateConfiguration(
        templateId || "default-template",
        "/",
        "Home",
        JSON.stringify(sanitizedLayout || {}),
        JSON.stringify(sanitizedTheme || {}),
      );

      alert("Successfully published to your live storefront!");
    } catch (error) {
      console.error("Publishing failed:", error);
      alert("Error publishing template. Check the console.");
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <button
      onClick={handlePublish}
      disabled={isPublishing}
      className={`p-2 sm:px-3 sm:py-1.5 rounded-md shadow-sm flex items-center gap-1.5 transition-colors ${
        isPublishing
          ? "bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] border border-[var(--color-border-default)] cursor-not-allowed shadow-none"
          : "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] hover:bg-[var(--color-brand-hover)]"
      }`}
    >
      <SaveIcon className="w-3.5 h-3.5" />
      <span className="hidden lg:inline text-xs font-bold">
        {isPublishing ? "Publishing..." : "Publish"}
      </span>
    </button>
  );
}

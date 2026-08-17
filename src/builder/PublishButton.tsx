"use client";

import { useState } from "react";
import { publishTemplateAction } from "@/src/actions/template.actions";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import { useToast } from "@/src/context/ToastContext";
import { RocketIcon, SaveIcon } from "@/src/components/icons";

interface PublishButtonProps {
  storeId: string;
  templateId?: string;
  activePage?: string;
  onBeforePublish?: () => Promise<void>;
}

export default function PublishButton({
  templateId,
  onBeforePublish,
}: PublishButtonProps) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const { showToast } = useToast();

  const handlePublish = async () => {
    setIsPublishing(true);

    try {
      // 1. Flush any pending autosave so the latest draft is in the DB.
      if (onBeforePublish) await onBeforePublish();

      // 2. Promote draft -> live for every page + theme + navigation, and
      // record a version snapshot for rollback.
      const result = await publishTemplateAction(
        templateId || "default-template",
      );

      if (result.success) {
        showToast(
          "Storefront published",
          result.message,
          "success",
        );
      } else {
        showToast(
          "Publish failed",
          result.message,
          "error",
        );
      }
    } catch (error) {
      console.error("Publishing failed:", error);
      showToast(
        "Publish failed",
        "Something went wrong while publishing. Check the console.",
        "error",
      );
    } finally {
      setIsPublishing(false);
      setShowConfirm(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setShowConfirm(true)}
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

      <ConfirmationModal
        isOpen={showConfirm}
        onClose={() => {
          if (!isPublishing) setShowConfirm(false);
        }}
        onConfirm={handlePublish}
        title="Publish your storefront?"
        description="Your current draft becomes the live store. Visitors will see these changes immediately, and a new version snapshot is created so you can restore it later."
        confirmText="Publish"
        cancelText="Not yet"
        confirmVariant="brand"
        isLoading={isPublishing}
        icon={<RocketIcon className="w-5 h-5" />}
      />
    </>
  );
}

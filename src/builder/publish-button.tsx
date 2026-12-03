"use client";

import { useState } from "react";
import { publishTemplateAction } from "@/src/actions/template.actions";
import ConfirmationModal from "@/src/components/confirmation-modal";
import { useToast } from "@/src/context/toast-context";
import { Loader2Icon, RocketIcon, SaveIcon } from "@/src/components/icons";
import { DEFAULT_TEMPLATE_ID } from "@/src/templates/registry";

interface PublishButtonProps {
  storeId: string;
  templateId?: string;
  activePage?: string;
  onBeforePublish?: () => Promise<boolean | void>;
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
      if (onBeforePublish) {
        const ok = await onBeforePublish();
        if (ok === false) {
          showToast(
            "Save before publish failed",
            "Could not persist latest draft changes before publishing.",
            "error",
          );
          return;
        }
      }

      const result = await publishTemplateAction(
        templateId || DEFAULT_TEMPLATE_ID,
      );

      if (result.success) {
        showToast("Storefront published", result.message, "success");
      } else {
        showToast("Publish failed", result.message, "error");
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
        type="button"
        onClick={() => setShowConfirm(true)}
        disabled={isPublishing}
        className="dash-btn-primary shadow-none relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 h-10 sm:h-8 px-3.5 rounded-full inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-55 disabled:cursor-not-allowed"
      >
        {isPublishing ? (
          <Loader2Icon className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
        ) : (
          <SaveIcon className="hidden sm:block w-3.5 h-3.5" strokeWidth={1.75} />
        )}
        <span className="text-[12.5px] sm:text-[12px] font-medium">
          {isPublishing ? "Publishing…" : "Publish"}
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

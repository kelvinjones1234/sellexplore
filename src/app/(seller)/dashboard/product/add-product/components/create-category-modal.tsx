"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ImageIcon, XCircleIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { createCategoryAction } from "@/src/actions/category.actions";
import { CatalogModal } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";

export interface CreateCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string, image: File | null) => void;
}

export default function CreateCategoryModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateCategoryModalProps) {
  const [name, setName] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    image?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const previewUrl = useMemo(
    () => (image ? URL.createObjectURL(image) : null),
    [image],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetState = () => {
    setName("");
    setImage(null);
    setIsLoading(false);
    setFieldErrors({});
    setServerError(null);
  };

  const handleClose = () => {
    if (isLoading) return;
    resetState();
    onClose();
  };

  const validateFields = () => {
    const errors: { name?: string; image?: string } = {};
    if (!name.trim()) {
      errors.name = "Category name is required";
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors = validateFields();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    setServerError(null);

    try {
      let imageUrl: string | null = null;

      if (image) {
        const formData = new FormData();
        formData.append("file", image);

        const uploadResponse = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload image to server");
        }

        const uploadData = await uploadResponse.json();
        if (uploadData.url) {
          imageUrl = uploadData.url;
        }
      }

      const result = await createCategoryAction({ name, imageUrl });

      if (!result.success || !result.category) {
        throw new Error(result.error || "Failed to create category");
      }

      onSubmit(result.category.name, image);
      resetState();
      onClose();
    } catch (error: unknown) {
      setServerError(
        (error instanceof Error ? error.message : null) ||
          "An error occurred while saving",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFieldErrors((prev) => ({ ...prev, image: undefined }));
      if (!file.type.startsWith("image/")) {
        setFieldErrors((prev) => ({
          ...prev,
          image: "Please upload a valid image file.",
        }));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setFieldErrors((prev) => ({
          ...prev,
          image: "Image size must be less than 5MB.",
        }));
        return;
      }
      setImage(file);
    }
  };

  return (
    <CatalogModal
      isOpen={isOpen}
      onClose={handleClose}
      title="New category"
      subtitle="Add a category to group your products."
      maxWidth="sm"
      zIndexClass="z-[60]"
      disableClose={isLoading}
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            disabled={isLoading}
            className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-category-modal-form"
            disabled={isLoading}
            className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
          >
            {isLoading ? "Creating..." : "Create category"}
          </button>
        </>
      }
    >
      <form
        id="create-category-modal-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {serverError && (
          <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger)]/20 text-[12.5px] text-[var(--dash-danger)]">
            {serverError}
          </div>
        )}

        <FloatingLabelInput
          id="new-category-name"
          type="text"
          name="Category name"
          placeholder="Category name"
          aria-required="true"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setFieldErrors((prev) => ({ ...prev, name: undefined }));
          }}
          error={fieldErrors.name}
        />

        <div className="space-y-1.5">
          <span className="block text-[12.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink-secondary)]">
            Cover image (optional)
          </span>
          <div className="flex items-center gap-3.5 p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <label className="relative shrink-0 w-14 h-14 flex items-center justify-center rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] overflow-hidden cursor-pointer hover:border-[var(--dash-brand)] transition-colors">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Category preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon
                  className="w-5 h-5 text-[var(--dash-ink-muted)]"
                  strokeWidth={1.6}
                />
              )}
              <input
                id="category-image"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
                disabled={isLoading}
              />
            </label>

            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                {image ? image.name : "No image selected"}
              </p>
              <div className="flex items-center gap-3 mt-1">
                <label
                  htmlFor="category-image"
                  className="text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] cursor-pointer"
                >
                  {image ? "Replace" : "Upload image"}
                </label>
                {image && (
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="text-[12px] font-medium text-[var(--dash-danger)] hover:opacity-80 inline-flex items-center gap-1"
                  >
                    <XCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[var(--dash-ink-muted)] mt-0.5">
                PNG, JPG, GIF up to 5MB
              </p>
            </div>
          </div>
          {fieldErrors.image && (
            <p className="text-[12px] text-[var(--dash-danger)]">
              {fieldErrors.image}
            </p>
          )}
        </div>
      </form>
    </CatalogModal>
  );
}

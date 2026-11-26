"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { ImageIcon, Trash2Icon, XCircleIcon } from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import { useToast } from "@/src/context/toast-context";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/src/actions/category.actions";
import { Category } from "../product.types";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { CatalogModal } from "./catalog-primitives";

interface CategoryManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryChanged?: () => void;
  initialCategory?: Category | null;
}

const NAME_MAX = 50;
const DESC_MAX = 200;

const CategoryManager: React.FC<CategoryManagerProps> = ({
  isOpen,
  onClose,
  onCategoryChanged,
  initialCategory,
}) => {
  const { showToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [isSaving, setIsSaving] = useState(false);

  // Delete State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(
    initialCategory?.id ?? null,
  );
  const [name, setName] = useState(initialCategory?.name ?? "");
  const [description, setDescription] = useState(
    initialCategory?.description ?? "",
  );
  const [nameTouched, setNameTouched] = useState(false);

  // Image state
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(
    initialCategory?.image ?? null,
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  const previewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : null),
    [imageFile],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setNameTouched(false);
    setImageFile(null);
    setImageRemoved(false);
    setExistingImageUrl(null);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImageRemoved(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameTouched(true);
      nameInputRef.current?.focus();
      showToast(
        "Name required",
        "Give this category a name before saving",
        "warning",
      );
      return;
    }

    setIsSaving(true);
    try {
      let imageUrl: string | null = existingImageUrl;

      if (imageFile) {
        const uploadFormData = new FormData();
        uploadFormData.append("file", imageFile);

        const uploadResponse = await fetch("/api/upload", {
          method: "POST",
          body: uploadFormData,
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload category image");
        }

        const uploadData = await uploadResponse.json();
        if (uploadData.url) {
          imageUrl = uploadData.url;
        }
      } else if (imageRemoved) {
        imageUrl = null;
      }

      if (editingId) {
        const result = await updateCategoryAction({
          id: editingId,
          name,
          description,
          imageUrl,
        });
        if (!result.success) {
          throw new Error(result.error || "Failed to update category");
        }
        showToast("Category updated", name, "success");
      } else {
        const result = await createCategoryAction({
          name,
          description,
          imageUrl,
        });
        if (!result.success) {
          throw new Error(result.error || "Failed to create category");
        }
        showToast("Category created", name, "success");
      }

      onCategoryChanged?.();
      resetForm();
      onClose();
    } catch (error: unknown) {
      showToast(
        "Could not save category",
        (error instanceof Error ? error.message : null) || "Please try again",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteCategoryAction(id);
      if (!result.success) {
        setDeleteError(result.error || "Failed to delete category");
        return;
      }
      showToast("Category deleted", name || "", "success");
      setIsDeleteModalOpen(false);
      onCategoryChanged?.();
      onClose();
    } catch (error: unknown) {
      setDeleteError(
        (error instanceof Error ? error.message : null) ||
          "Failed to delete category",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const displayImage = previewUrl || (!imageRemoved ? existingImageUrl : null);

  return (
    <>
      <CatalogModal
        isOpen={isOpen}
        onClose={onClose}
        title={editingId ? "Edit category" : "New category"}
        subtitle={
          editingId
            ? "Update category name, description, or cover image."
            : "Organize products so customers can filter your storefront."
        }
        maxWidth="sm"
        disableClose={isSaving}
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            {editingId ? (
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setIsDeleteModalOpen(true);
                }}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[13px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50"
              >
                <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="category-manager-form"
                disabled={isSaving}
                className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
              >
                {isSaving
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add category"}
              </button>
            </div>
          </div>
        }
      >
        <form
          id="category-manager-form"
          onSubmit={handleSave}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <FloatingLabelInput
              ref={nameInputRef}
              id="category-name"
              name="category-name"
              type="text"
              placeholder="Category name"
              value={name}
              maxLength={NAME_MAX}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setNameTouched(true)}
              error={
                nameTouched && !name.trim() ? "A name is required." : undefined
              }
            />
            <p className="text-right text-[11px] text-[var(--dash-ink-muted)]">
              {name.length}/{NAME_MAX}
            </p>
          </div>

          <div className="space-y-1.5">
            <FloatingLabelTextarea
              id="category-desc"
              name="category-desc"
              placeholder="Description"
              value={description}
              maxLength={DESC_MAX}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
            <div className="flex items-start justify-between gap-3">
              <p className="text-[11px] text-[var(--dash-ink-muted)]">
                Optional summary shown on category pages.
              </p>
              <p className="shrink-0 text-[11px] text-[var(--dash-ink-muted)]">
                {description.length}/{DESC_MAX}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[12.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink-secondary)]">
              Cover image
            </span>
            <div className="flex items-center gap-3.5 p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
              <label className="relative shrink-0 w-14 h-14 flex items-center justify-center rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] overflow-hidden cursor-pointer hover:border-[var(--dash-brand)] transition-colors">
                {displayImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={displayImage}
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
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    setImageFile(e.target.files?.[0] || null);
                    setImageRemoved(false);
                  }}
                />
              </label>

              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                  {imageFile
                    ? imageFile.name
                    : displayImage
                      ? "Current cover image"
                      : "No image selected"}
                </p>
                <div className="flex items-center gap-3 mt-1">
                  <label className="text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] cursor-pointer">
                    {displayImage ? "Replace" : "Upload image"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        setImageFile(e.target.files?.[0] || null);
                        setImageRemoved(false);
                      }}
                    />
                  </label>
                  {displayImage && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="text-[12px] font-medium text-[var(--dash-danger)] hover:opacity-80 inline-flex items-center gap-1"
                    >
                      <XCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      </CatalogModal>

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeleting) {
            setIsDeleteModalOpen(false);
            setDeleteError(null);
          }
        }}
        onConfirm={() => {
          if (editingId) handleDelete(editingId);
        }}
        title="Delete category"
        description={
          <>
            Delete{" "}
            <span className="font-semibold text-[var(--dash-ink)]">{name}</span>
            ? This action cannot be undone.
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-4 h-4" strokeWidth={1.75} />}
      />
    </>
  );
};

export default CategoryManager;

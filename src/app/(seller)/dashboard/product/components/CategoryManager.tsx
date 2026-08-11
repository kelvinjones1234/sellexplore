"use client";

import React, { useState, useEffect, useRef } from "react";
import { ImageIcon, Loader2Icon, Trash2Icon, XCircleIcon, XIcon } from "@/src/components/icons";
import { Category } from "../types";
import { useToast } from "@/src/context/ToastContext";
import {
  getCategoriesAction,
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/src/actions/category.actions";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelTextarea from "@/src/components/FloatingLabelTextarea";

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
  const formTopRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // State
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [query, setQuery] = useState("");

  // Delete State
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null,
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(
    initialCategory?.id ?? null,
  );
  const [editingName, setEditingName] = useState<string | null>(
    initialCategory?.name ?? null,
  );
  const [name, setName] = useState(initialCategory?.name ?? "");
  const [description, setDescription] = useState(
    initialCategory?.description ?? "",
  );
  const [nameTouched, setNameTouched] = useState(false);

  // Image state — tracks three things separately so an untouched image
  // is never accidentally overwritten with null on save.
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(
    initialCategory?.image ?? null,
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchCategories();
    }
  }, [isOpen]);

  // Create/revoke the object URL for the selected file exactly once per file,
  // instead of on every render.
  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const fetchCategories = async () => {
    setIsLoading(true);
    try {
      const data = await getCategoriesAction();
      if (!data.success) {
        throw new Error(data.error || "Failed to load categories");
      }
      setCategories(data.categories);
    } catch (error: unknown) {
      showToast(
        "Error",
        (error instanceof Error ? error.message : null) ||
          "Failed to load categories",
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setEditingName(null);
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

  const openDeleteModal = (category: Category) => {
    setDeleteError(null);
    setCategoryToDelete(category);
    setIsDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setIsDeleteModalOpen(false);
    setCategoryToDelete(null);
    setDeleteError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameTouched(true);
      showToast(
        "Name required",
        "Give this category a name before saving",
        "warning",
      );
      return;
    }

    setIsSaving(true);
    try {
      // Default to whatever image already existed. Only change it if the
      // person picked a new file, or explicitly removed it.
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

      await fetchCategories();
      onCategoryChanged?.();
      resetForm();
    } catch (error: unknown) {
      showToast(
        "Couldn't save category",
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
      showToast("Category deleted", categoryToDelete?.name || "", "success");
      setIsDeleteModalOpen(false);
      setCategoryToDelete(null);
      await fetchCategories();
      onCategoryChanged?.();
    } catch (error: unknown) {
      setDeleteError(
        (error instanceof Error ? error.message : null) ||
          "Failed to delete category",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const displayImage = previewUrl || (!imageRemoved ? existingImageUrl : null);
  const filteredCategories = query.trim()
    ? categories.filter((c) =>
        c.name.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : categories;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage categories"
        className="modal-sheet bg-[var(--color-bg-surface)] rounded-t-2xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[92vh] sm:max-h-[85vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex justify-between items-center px-5 py-4 border-b border-[var(--color-border-default)]">
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
            Manage categories
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5" ref={formTopRef}>
          <div className="space-y-6">
            {/* Create / Edit Form */}
            <form onSubmit={handleSave} className="space-y-4">
              {editingId ? (
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  Edit category
                </h3>
              ) : (
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  New category
                </h3>
              )}

              <div className="space-y-4">
                <div className="relative">
                  <FloatingLabelInput
                    ref={nameInputRef}
                    name="category-name"
                    value={name}
                    maxLength={NAME_MAX}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => setNameTouched(true)}
                    placeholder="Name"
                    error={
                      nameTouched && !name.trim()
                        ? "A name is required."
                        : undefined
                    }
                  />
                  <span className="absolute right-4 top-2 text-[10px] text-[var(--color-text-muted)] tabular-nums pointer-events-none">
                    {name.length}/{NAME_MAX}
                  </span>
                </div>

                <div className="relative">
                  <FloatingLabelTextarea
                    id="category-desc"
                    name="category-desc"
                    value={description}
                    maxLength={DESC_MAX}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Description (optional)"
                    rows={3}
                  />
                  <span className="absolute right-4 bottom-2 text-[10px] text-[var(--color-text-muted)] tabular-nums pointer-events-none">
                    {description.length}/{DESC_MAX}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                    Image
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="relative shrink-0 w-14 h-14 flex items-center justify-center rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)] overflow-hidden cursor-pointer hover:border-[var(--color-brand-primary)] transition-colors">
                      {displayImage ? (
                        <img
                          src={displayImage}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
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
                      <p className="text-sm text-[var(--color-text-secondary)] truncate">
                        {imageFile
                          ? imageFile.name
                          : displayImage
                            ? "Current image"
                            : "No image set"}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-[var(--color-text-muted)]">
                          Tap to upload
                        </span>
                        {displayImage && (
                          <button
                            type="button"
                            onClick={handleRemoveImage}
                            className="text-xs font-medium text-red-500 hover:text-red-600 inline-flex items-center gap-1"
                          >
                            <XCircleIcon className="w-3 h-3" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-1">
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="h-9 px-4 rounded-lg text-sm font-medium bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center justify-center gap-2 h-9 px-4 rounded-lg text-sm font-medium bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] transition-colors disabled:opacity-50"
                  >
                    {isSaving && (
                      <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                    )}
                    {editingId ? "Save changes" : "Add category"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={() => {
          if (categoryToDelete) handleDelete(categoryToDelete.id);
        }}
        title="Delete category"
        description={
          <>
            Delete{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {categoryToDelete?.name}
            </span>
            ? This can't be undone.
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-5 h-5" />}
      />

      <style jsx>{`
        .modal-backdrop {
          animation: fade-in 0.15s ease-out;
        }
        .modal-sheet {
          animation: sheet-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes sheet-in {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .modal-backdrop,
          .modal-sheet {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
};

export default CategoryManager;

"use client";

import React, { useState, useEffect } from "react";
import { X, Edit2, Trash2, Image as ImageIcon, Loader2 } from "lucide-react";
import { Category } from "../types";
import { useToast } from "@/src/context/ToastContext";
import {
  getCategoriesAction,
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/src/actions/category.actions";
import ConfirmationModal from "@/src/components/ConfirmationModal";

interface CategoryManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryChanged?: () => void;
}

const CategoryManager: React.FC<CategoryManagerProps> = ({
  isOpen,
  onClose,
  onCategoryChanged,
}) => {
  const { showToast } = useToast();

  // State
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Delete State
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null,
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchCategories();
    } else {
      resetForm();
    }
  }, [isOpen]);

  const fetchCategories = async () => {
    setIsLoading(true);
    try {
      const data = await getCategoriesAction();
      if (!data.success) {
        throw new Error(data.error || "Failed to load categories");
      }
      setCategories(data.categories);
    } catch (error: any) {
      showToast("Error", error.message || "Failed to load categories", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setImageFile(null);
  };

  const handleEdit = (category: Category) => {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description || "");
    setImageFile(null);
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
      showToast("Validation Error", "Category name is required", "warning");
      return;
    }

    setIsSaving(true);
    try {
      let imageUrl: string | null = null;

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
        showToast("Success", "Category updated successfully", "success");
      } else {
        const result = await createCategoryAction({
          name,
          description,
          imageUrl,
        });
        if (!result.success) {
          throw new Error(result.error || "Failed to create category");
        }
        showToast("Success", "Category created successfully", "success");
      }

      await fetchCategories();
      onCategoryChanged?.();
      resetForm();
    } catch (error: any) {
      showToast("Error", error.message || "Failed to save category", "error");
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
      showToast("Deleted", "Category deleted successfully", "success");
      setIsDeleteModalOpen(false);
      setCategoryToDelete(null);
      await fetchCategories();
      onCategoryChanged?.();
    } catch (error: any) {
      setDeleteError(error.message || "Failed to delete category");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xl w-full max-w-[340px] md:max-w-md max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex-shrink-0 flex justify-between items-center px-5 py-4 border-b border-[var(--color-border-strong)]">
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
            Manage Categories
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-5">
            {/* Create / Edit Form */}
            <form onSubmit={handleSave} className="space-y-4">
              <h3 className="text-sm font-medium text-[var(--color-text-primary)]">
                {editingId ? "Edit Category" : "Create New Category"}
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-transparent border border-[var(--color-border-default)] rounded-lg text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand-primary)] transition"
                    placeholder="e.g. Electronics"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                    Description (Optional)
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-transparent border border-[var(--color-border-default)] rounded-lg text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand-primary)] transition min-h-[80px] resize-none"
                    placeholder="Category description..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                    Category Image
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)] overflow-hidden cursor-pointer hover:border-[var(--color-brand-primary)] transition">
                      {imageFile ? (
                        <img
                          src={URL.createObjectURL(imageFile)}
                          alt="preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          setImageFile(e.target.files?.[0] || null)
                        }
                      />
                    </label>
                    <span className="text-sm text-[var(--color-text-secondary)] truncate">
                      {imageFile ? imageFile.name : "Upload an image"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] transition"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] transition disabled:opacity-50"
                  >
                    {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editingId ? "Update Category" : "Add Category"}
                  </button>
                </div>
              </div>
            </form>

            <hr className="border-[var(--color-border-strong)]" />

            {/* Category List */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-[var(--color-text-primary)]">
                Existing Categories
              </h3>

              {isLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin text-[var(--color-brand-primary)]" />
                </div>
              ) : categories.length === 0 ? (
                <p className="text-center text-[var(--color-text-muted)] text-sm py-6">
                  No categories found. Create one above.
                </p>
              ) : (
                <div className="space-y-3">
                  {categories.map((category) => (
                    <div
                      key={category.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 flex-1 overflow-hidden">
                        <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)] overflow-hidden">
                          {category.image ? (
                            <img
                              src={category.image}
                              alt={category.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
                          )}
                        </div>
                        <div className="flex flex-col overflow-hidden">
                          <p className="text-sm text-[var(--color-text-primary)] truncate">
                            {category.name}
                          </p>
                          {category.description && (
                            <p className="text-xs text-[var(--color-text-secondary)] truncate">
                              {category.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleEdit(category)}
                          className="p-2 rounded-lg hover:bg-[var(--color-bg-secondary)] transition text-[var(--color-text-secondary)]"
                          aria-label="Edit category"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openDeleteModal(category)}
                          className="p-2 rounded-lg hover:bg-red-500/10 transition text-red-500"
                          aria-label="Delete category"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={() => {
          if (categoryToDelete) handleDelete(categoryToDelete.id);
        }}
        title="Delete Category"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {categoryToDelete?.name}
            </span>
            ? This action is irreversible and cannot be undone.
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2 className="w-5 h-5" />}
      />
    </div>
  );
};

export default CategoryManager;

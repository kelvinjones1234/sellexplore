// "use client";

// import React, { useEffect, useState, useCallback } from "react";
// import { X, Image as ImagePlus, Trash2, Plus } from "lucide-react";
// import FloatingLabelInput from "@/app/component/fields/Input";
// import { useAuth } from "@/context/AuthContext";

// interface CategoryManagerProps {
//   isOpen: boolean;
//   onClose: () => void;
// }

// interface Category {
//   id: number | string;
//   name: string;
//   image: File | null;
//   preview: string | null;
//   isNew: boolean;
//   hasChanged?: boolean;
// }

// export default function CategoryManager({
//   isOpen,
//   onClose,
// }: CategoryManagerProps) {
//   const [categories, setCategories] = useState<Category[]>([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);
//   const { accessToken, isAuthenticated } = useAuth();

//   // Fetch categories when modal opens
//   const fetchCategories = useCallback(async () => {
//     if (!isAuthenticated) {
//       setError("Authentication required");
//       return;
//     }

//     try {
//       setIsLoading(true);
//       setError(null);
//       const result = await apiClient.getCatForManager();

//       setCategories(
//         result.map((cat) => ({
//           id: cat.id,
//           name: cat.name,
//           image: null,
//           preview: cat.image || null,
//           isNew: false,
//           hasChanged: false,
//         }))
//       );
//     } catch (err: any) {
//       console.error("Failed to fetch categories:", err);
//       setError(err.message || "Failed to fetch categories");
//     } finally {
//       setIsLoading(false);
//     }
//   }, [isAuthenticated]);

//   useEffect(() => {
//     if (isOpen && isAuthenticated) {
//       fetchCategories();
//     }
//   }, [isOpen, isAuthenticated, fetchCategories]);

//   // Cleanup preview URLs when component unmounts or categories change
//   useEffect(() => {
//     return () => {
//       categories.forEach((cat) => {
//         if (cat.preview && cat.preview.startsWith("blob:")) {
//           URL.revokeObjectURL(cat.preview);
//         }
//       });
//     };
//   }, [categories]);

//   const handleAddCategory = () => {
//     setCategories((prevCategories) => [
//       ...prevCategories,
//       {
//         id: `new-${Date.now()}`,
//         name: "",
//         image: null,
//         preview: null,
//         isNew: true,
//         hasChanged: true,
//       },
//     ]);
//   };

//   const handleNameChange = (id: string | number, value: string) => {
//     setCategories((prevCategories) =>
//       prevCategories.map((c) =>
//         c.id === id ? { ...c, name: value, hasChanged: true } : c
//       )
//     );
//   };

//   const handleImageChange = (id: string | number, file: File | null) => {
//     setCategories((prevCategories) =>
//       prevCategories.map((c) => {
//         if (c.id === id) {
//           if (c.preview && c.preview.startsWith("blob:")) {
//             URL.revokeObjectURL(c.preview);
//           }
//           return {
//             ...c,
//             image: file,
//             preview: file ? URL.createObjectURL(file) : c.preview,
//             hasChanged: true,
//           };
//         }
//         return c;
//       })
//     );
//   };

//   const handleDeleteCategory = async (id: number | string) => {
//     try {
//       setIsLoading(true);
//       setError(null);

//       if (typeof id === "string") {
//         setCategories(categories.filter((c) => c.id !== id));
//       } else {
//         await apiClient.deleteCategory(id);
//         setCategories(categories.filter((c) => c.id !== id));
//       }
//     } catch (err: any) {
//       console.error("Failed to delete category:", err);
//       setError(err.message || "Failed to delete category");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const validateCategories = () => {
//     return categories.every((cat) => {
//       if (cat.hasChanged || cat.isNew) {
//         return cat.name.trim().length > 0;
//       }
//       return true;
//     });
//   };

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();

//     if (!validateCategories()) {
//       setError("All categories must have a name");
//       return;
//     }

//     try {
//       setIsLoading(true);
//       setError(null);

//       const categoriesToAdd = categories.filter(
//         (c) => c.isNew && c.name.trim()
//       );
//       const categoriesToUpdate = categories.filter(
//         (c) => !c.isNew && c.hasChanged
//       );

//       const addPromises = categoriesToAdd.map((cat) =>
//         apiClient.addCategory(cat.name, cat.image)
//       );
//       const updatePromises = categoriesToUpdate.map((cat) =>
//         apiClient.updateCategory(Number(cat.id), cat.name, cat.image)
//       );

//       await Promise.all([...addPromises, ...updatePromises]);

//       // Clean up blob URLs
//       categories.forEach((cat) => {
//         if (cat.preview && cat.preview.startsWith("blob:")) {
//           URL.revokeObjectURL(cat.preview);
//         }
//       });

//       // Refresh categories after successful submission
//       await fetchCategories();
//       onClose();
//     } catch (err: any) {
//       console.error("Failed to update categories:", err);
//       setError(err.message || "Failed to update categories");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   if (!isOpen) return null;

//   return (
//     <div className="fixed inset-0 bg-black bg-opacity-50 text-[var(--color-text-secondary)] flex items-center justify-center z-50">
//       <div className="bg-[var(--color-bg-surface)] rounded-3xl shadow-xl w-11/12 max-w-md max-h-[80vh] flex flex-col animate-in fade-in-0 zoom-in-95">
//         <div className="flex-shrink-0 justify-between items-center p-6 border-b border-[var(--color-border-strong)]">
//           <div className="flex justify-between items-center">
//             <h2 className="text-md text-[var(--color-text-primary)]">
//               Manage Categories
//             </h2>
//             <button
//               onClick={onClose}
//               className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
//               aria-label="Close modal"
//               disabled={isLoading}
//             >
//               <X className="w-5 h-5 text-[var(--color-text-secondary)]" />
//             </button>
//           </div>

//           {error && (
//             <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
//               {error}
//             </div>
//           )}
//         </div>

//         <div className="flex-1 overflow-y-auto px-6 py-4">
//           <form onSubmit={handleSubmit}>
//             <div className="space-y-4">
//               {isLoading && !error && (
//                 <p className="text-center text-[var(--color-text-muted)] text-sm">
//                   Loading...
//                 </p>
//               )}
//               {!isLoading && categories.length === 0 && !error && (
//                 <p className="text-center text-[var(--color-text-muted)] text-sm">
//                   No categories found. Click "Add new category" to begin.
//                 </p>
//               )}
//               {!isLoading &&
//                 categories.map((cat) => (
//                   <div
//                     key={cat.id}
//                     className="flex items-center justify-between gap-3"
//                   >
//                     <label className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)] overflow-hidden cursor-pointer hover:border-[var(--color-brand-primary)] transition">
//                       {cat.preview ? (
//                         <img
//                           src={cat.preview}
//                           alt="preview"
//                           className="w-full h-full object-cover"
//                         />
//                       ) : (
//                         <ImagePlus className="w-5 h-5 text-[var(--color-text-secondary)]" />
//                       )}
//                       <input
//                         type="file"
//                         accept="image/*"
//                         className="hidden"
//                         onChange={(e) =>
//                           handleImageChange(cat.id, e.target.files?.[0] || null)
//                         }
//                         disabled={isLoading}
//                       />
//                     </label>

//                     <FloatingLabelInput
//                       type="text"
//                       name={`category-${cat.id}`}
//                       placeholder="Enter category name"
//                       value={cat.name}
//                       onChange={(e) => handleNameChange(cat.id, e.target.value)}
//                       disabled={isLoading}
//                     />

//                     <button
//                       type="button"
//                       onClick={() => handleDeleteCategory(cat.id)}
//                       className="flex-shrink-0 p-2 rounded-lg hover:bg-[var(--color-bg-secondary)] transition"
//                       disabled={isLoading}
//                       aria-label="Delete category"
//                     >
//                       <Trash2 className="w-4 h-4 text-[var(--color-text-secondary)]" />
//                     </button>
//                   </div>
//                 ))}
//               <div className="flex justify-end">
//                 <button
//                   type="button"
//                   onClick={handleAddCategory}
//                   className="text-[var(--color-brand-primary)] text-sm font-medium hover:text-[var(--color-brand-hover)] transition disabled:opacity-50 flex items-center gap-1"
//                   disabled={isLoading}
//                   aria-label="Add new category"
//                 >
//                   <Plus className="w-4 h-4" />
//                   Add new category
//                 </button>
//               </div>
//             </div>
//             <div className="flex justify-end gap-4 mt-6">
//               <button
//                 type="button"
//                 onClick={onClose}
//                 className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] transition"
//                 aria-label="Cancel"
//                 disabled={isLoading}
//               >
//                 Cancel
//               </button>
//               <button
//                 type="submit"
//                 disabled={isLoading || !categories.some((c) => c.hasChanged)}
//                 className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] transition disabled:opacity-50"
//                 aria-label="Update product categories"
//               >
//                 {isLoading ? "Updating..." : "Update Categories"}
//               </button>
//             </div>
//           </form>
//         </div>
//       </div>
//     </div>
//   );
// }

"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Plus,
  Edit2,
  Trash2,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { Category } from "../types";
import { useToast } from "@/src/context/ToastContext";

// TODO: Import your Server Actions here
// import {
//   getCategoriesAction,
//   createCategoryAction,
//   updateCategoryAction,
//   deleteCategoryAction
// } from "@/app/actions/category.actions";

interface CategoryManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

const CategoryManager: React.FC<CategoryManagerProps> = ({
  isOpen,
  onClose,
}) => {
  const { showToast } = useToast();

  // State
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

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
      // TODO: Replace with your Server Action
      // const data = await getCategoriesAction();
      // setCategories(data);

      // Placeholder data for UI testing
      setCategories([]);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Validation Error", "Category name is required", "warning");
      return;
    }

    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.append("name", name);
      if (description) formData.append("description", description);
      if (imageFile) formData.append("image", imageFile);

      if (editingId) {
        formData.append("id", editingId);
        // TODO: await updateCategoryAction(formData);
        showToast("Success", "Category updated successfully", "success");
      } else {
        // TODO: await createCategoryAction(formData);
        showToast("Success", "Category created successfully", "success");
      }

      await fetchCategories();
      resetForm();
    } catch (error: any) {
      showToast("Error", error.message || "Failed to save category", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this category?"))
      return;

    setIsDeleting(id);
    try {
      // TODO: await deleteCategoryAction(id);
      showToast("Deleted", "Category deleted successfully", "success");
      await fetchCategories();
    } catch (error: any) {
      showToast("Error", error.message || "Failed to delete category", "error");
    } finally {
      setIsDeleting(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-0">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-2xl bg-[var(--color-bg-primary)] rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border-default)]">
          <h2 className="text-xl font-semibold text-[var(--color-text-primary)]">
            Manage Categories
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-8">
          {/* Create / Edit Form */}
          <form
            onSubmit={handleSave}
            className="bg-[var(--color-bg-surface)] p-5 rounded-xl border border-[var(--color-border-default)]"
          >
            <h3 className="text-sm font-medium text-[var(--color-text-primary)] mb-4">
              {editingId ? "Edit Category" : "Create New Category"}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-lg text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand-primary)]"
                  placeholder="e.g. Electronics"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Description (Optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-lg text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand-primary)] min-h-[80px] resize-none"
                  placeholder="Category description..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Category Image
                </label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center justify-center w-12 h-12 rounded-lg border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-primary)] cursor-pointer hover:border-[var(--color-brand-primary)] transition-colors">
                    <ImageIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        setImageFile(e.target.files?.[0] || null)
                      }
                    />
                  </label>
                  <span className="text-sm text-[var(--color-text-secondary)]">
                    {imageFile ? imageFile.name : "Upload an image"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? "Update Category" : "Add Category"}
                </button>
              </div>
            </div>
          </form>

          {/* Category List */}
          <div>
            <h3 className="text-sm font-medium text-[var(--color-text-primary)] mb-4">
              Existing Categories
            </h3>

            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--color-brand-primary)]" />
              </div>
            ) : categories.length === 0 ? (
              <div className="text-center py-8 text-[var(--color-text-secondary)] text-sm border border-dashed border-[var(--color-border-default)] rounded-xl">
                No categories found. Create one above.
              </div>
            ) : (
              <div className="grid gap-3">
                {categories.map((category) => (
                  <div
                    key={category.id}
                    className="flex items-center justify-between p-3 bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[var(--color-bg-primary)] flex items-center justify-center border border-[var(--color-border-default)] overflow-hidden shrink-0">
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
                      <div>
                        <p className="text-sm font-medium text-[var(--color-text-primary)]">
                          {category.name}
                        </p>
                        {category.description && (
                          <p className="text-xs text-[var(--color-text-secondary)] line-clamp-1">
                            {category.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleEdit(category)}
                        className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-primary)] hover:text-[var(--color-brand-primary)] transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(category.id)}
                        disabled={isDeleting === category.id}
                        className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-red-50 hover:text-red-500 transition-colors disabled:opacity-50"
                      >
                        {isDeleting === category.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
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
  );
};

export default CategoryManager;

// "use client";

// import React, { useEffect, useRef, useState } from "react";
// import { ExternalLink, Loader2, MoreHorizontal, Package, Trash2 } from "lucide-react";
// import { Category } from "../types";
// import { useToast } from "@/src/context/ToastContext";
// import {
//   deleteCategoryAction,
//   deleteCategoriesBulkAction,
// } from "@/src/actions/category.actions";
// import ConfirmationModal from "@/src/components/ConfirmationModal";

// type DeleteTarget =
//   | { kind: "single"; category: Category }
//   | { kind: "bulk"; ids: string[] };

// // CategoriesTab Component
// const CategoriesTab: React.FC<{
//   categories: Category[];
//   categoryPage: number;
//   setCategoryPage: React.Dispatch<React.SetStateAction<number>>;
//   categoryTotal: number;
//   itemsPerPage: number;
//   setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
//   loading: boolean;
//   error: string | null;
//   fetchCategories: () => Promise<void>;
// }> = ({
//   categories,
//   categoryPage,
//   setCategoryPage,
//   categoryTotal,
//   itemsPerPage,
//   setItemsPerPage,
//   loading,
//   error,
//   fetchCategories,
// }) => {
//   const { showToast } = useToast();
//   const totalPages = Math.ceil(categoryTotal / itemsPerPage);

//   const checkboxClass =
//     "h-4 w-4 rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] accent-[var(--color-brand-primary)] cursor-pointer focus:ring-1 focus:ring-[var(--color-brand-primary)] focus:outline-none";

//   // Selection State
//   const [selectedIds, setSelectedIds] = useState<string[]>([]);
//   const selectAllRef = useRef<HTMLInputElement>(null);

//   // Delete State
//   const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
//   const [isDeleting, setIsDeleting] = useState(false);
//   const [deleteError, setDeleteError] = useState<string | null>(null);

//   const allSelected =
//     categories.length > 0 && categories.every((c) => selectedIds.includes(c.id));
//   const someSelected =
//     categories.some((c) => selectedIds.includes(c.id)) && !allSelected;
//   const selectedCount = selectedIds.length;

//   useEffect(() => {
//     if (selectAllRef.current) {
//       selectAllRef.current.indeterminate = someSelected;
//     }
//   }, [someSelected]);

//   // --- Selection Handlers ---
//   const toggleRow = (id: string, checked: boolean) => {
//     setSelectedIds((prev) =>
//       checked ? [...prev, id] : prev.filter((x) => x !== id),
//     );
//   };

//   const toggleAll = () => {
//     if (allSelected) {
//       const pageIds = new Set(categories.map((c) => c.id));
//       setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
//     } else {
//       const pageIds = categories.map((c) => c.id);
//       setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
//     }
//   };

//   const clearSelection = () => setSelectedIds([]);

//   // --- Delete Handlers ---
//   const openSingleDeleteModal = (category: Category) => {
//     setDeleteError(null);
//     setDeleteTarget({ kind: "single", category });
//   };

//   const openBulkDeleteModal = () => {
//     if (selectedIds.length === 0) return;
//     setDeleteError(null);
//     setDeleteTarget({ kind: "bulk", ids: [...selectedIds] });
//   };

//   const closeDeleteModal = () => {
//     if (isDeleting) return;
//     setDeleteTarget(null);
//     setDeleteError(null);
//   };

//   const confirmDelete = () => {
//     if (!deleteTarget) return;
//     if (deleteTarget.kind === "bulk") {
//       handleBulkDelete(deleteTarget.ids);
//     } else {
//       handleSingleDelete(deleteTarget.category.id);
//     }
//   };

//   const handleSingleDelete = async (id: string) => {
//     setIsDeleting(true);
//     setDeleteError(null);
//     try {
//       const result = await deleteCategoryAction(id);
//       if (!result.success) {
//         setDeleteError(result.error || "Failed to delete category");
//         return;
//       }
//       showToast("Deleted", "Category deleted successfully", "success");
//       setDeleteTarget(null);
//       await fetchCategories();
//     } catch (error: any) {
//       setDeleteError(error.message || "Failed to delete category");
//     } finally {
//       setIsDeleting(false);
//     }
//   };

//   const handleBulkDelete = async (ids: string[]) => {
//     setIsDeleting(true);
//     setDeleteError(null);
//     try {
//       const result = await deleteCategoriesBulkAction(ids);
//       if (!result.success) {
//         setDeleteError(result.error || "Failed to delete categories");
//         return;
//       }

//       if (result.deletedCount && result.deletedCount > 0) {
//         showToast(
//           "Deleted",
//           `${result.deletedCount} ${
//             result.deletedCount === 1 ? "category" : "categories"
//           } deleted successfully`,
//           "success",
//         );
//       }

//       if (result.skipped && result.skipped.length > 0) {
//         showToast(
//           "Some categories skipped",
//           `${result.skipped.map((s) => s.name).join(", ")} still have products and were not deleted.`,
//           "warning",
//         );
//       }

//       setDeleteTarget(null);
//       setSelectedIds(result.skipped?.map((s) => s.id) || []);
//       await fetchCategories();
//     } catch (error: any) {
//       setDeleteError(error.message || "Failed to delete categories");
//     } finally {
//       setIsDeleting(false);
//     }
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-[var(--color-bg-primary)] flex items-center justify-center">
//         <div className="flex flex-col items-center gap-4">
//           <Loader2 className="w-8 h-8 animate-spin text-[var(--color-brand-primary)]" />
//           <span className="text-[var(--color-text-secondary)] font-medium">
//             Loading store data...
//           </span>
//         </div>
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="p-8 text-center">
//         <p className="text-red-500 mb-4">Error: {error}</p>
//         <button
//           onClick={fetchCategories}
//           className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg hover:bg-[var(--color-primary-hover)] transition-colors"
//         >
//           Retry
//         </button>
//       </div>
//     );
//   }

//   return (
//     <div>
//       {/* Bulk Selection Toolbar */}
//       {selectedCount > 0 && (
//         <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)]">
//           <span className="text-sm text-[var(--color-text-secondary)]">
//             <span className="font-medium text-[var(--color-text-primary)]">
//               {selectedCount}
//             </span>{" "}
//             {selectedCount === 1 ? "category selected" : "categories selected"}
//           </span>
//           <div className="flex items-center gap-2">
//             <button
//               onClick={clearSelection}
//               disabled={isDeleting}
//               className="px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors disabled:opacity-50"
//             >
//               Clear
//             </button>
//             <button
//               onClick={openBulkDeleteModal}
//               disabled={isDeleting}
//               className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               <Trash2 className="w-3.5 h-3.5" />
//               Bulk Delete
//             </button>
//           </div>
//         </div>
//       )}

//       {/* Mobile List View */}
//       <div className="md:hidden divide-y divide-[var(--color-border-default)] px-4">
//         {categories.length === 0 ? (
//           <EmptyState />
//         ) : (
//           categories.map((category) => (
//             <div
//               key={category.id}
//               className="flex items-center gap-3 py-4"
//             >
//               <input
//                 type="checkbox"
//                 checked={selectedIds.includes(category.id)}
//                 onChange={(e) => toggleRow(category.id, e.target.checked)}
//                 aria-label={`Select ${category.name}`}
//                 className={checkboxClass}
//               />
//               <div className="flex-1 flex items-center gap-3 min-w-0">
//                 <div className="w-12 h-12 bg-gray-200 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden">
//                   {category.image ? (
//                     <img
//                       src={`${category.image}`}
//                       alt={category.name}
//                       className="w-full h-full object-cover rounded-lg"
//                     />
//                   ) : (
//                     <Package className="w-6 h-6 text-[var(--color-text-secondary)]" />
//                   )}
//                 </div>
//                 <div className="text-xs min-w-0">
//                   <p className="font-medium text-[var(--color-text-primary)] truncate">
//                     {category.name}
//                   </p>
//                   <p className="text-[var(--color-text-secondary)]">
//                     {category.product_count ?? 0} items
//                   </p>
//                 </div>
//               </div>
//               <div className="flex items-center gap-1 flex-shrink-0">
//                 <a
//                   href={`/categories/${category.slug}`}
//                   className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors"
//                   target="_blank"
//                   rel="noopener noreferrer"
//                 >
//                   <ExternalLink className="w-4 h-4 text-[var(--color-text-secondary)]" />
//                 </a>
//                 <button className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors">
//                   <MoreHorizontal className="w-4 h-4 text-[var(--color-text-secondary)]" />
//                 </button>
//                 <button
//                   onClick={() => openSingleDeleteModal(category)}
//                   className="p-1.5 hover:bg-red-500/10 rounded-md transition-colors"
//                   aria-label={`Delete category ${category.name}`}
//                 >
//                   <Trash2 className="w-4 h-4 text-red-500" />
//                 </button>
//               </div>
//             </div>
//           ))
//         )}
//       </div>

//       {/* Desktop Table View */}
//       <div className="hidden md:block overflow-x-auto">
//         <table className="w-full min-w-[800px] border-separate border-spacing-0">
//           <thead>
//             <tr>
//               <th className="sticky left-0 z-30 w-12 px-4 py-3 text-left bg-[var(--color-bg-secondary)] border-b border-r border-[var(--color-border-default)]">
//                 <input
//                   ref={selectAllRef}
//                   type="checkbox"
//                   checked={allSelected}
//                   onChange={toggleAll}
//                   aria-label="Select all categories"
//                   className={checkboxClass}
//                 />
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
//                 Image
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
//                 Category
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
//                 Items
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
//                 Link
//               </th>
//             </tr>
//           </thead>
//           <tbody className="text-[var(--color-text-secondary)]">
//             {categories.map((category) => (
//               <tr
//                 key={category.id}
//                 className="group hover:bg-[var(--color-bg-surface)] transition-colors"
//               >
//                 <td className="sticky left-0 z-20 w-12 px-4 py-4 bg-[var(--color-bg-primary)] group-hover:bg-[var(--color-bg-surface)] border-b border-r border-[var(--color-border-default)]">
//                   <input
//                     type="checkbox"
//                     checked={selectedIds.includes(category.id)}
//                     onChange={(e) => toggleRow(category.id, e.target.checked)}
//                     aria-label={`Select ${category.name}`}
//                     className={checkboxClass}
//                   />
//                 </td>
//                 <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
//                   <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center">
//                     {category.image ? (
//                       <img
//                         src={`${category.image}`}
//                         alt={category.name}
//                         className="w-full h-full object-cover"
//                       />
//                     ) : (
//                       <Package className="w-5 h-5 text-[var(--color-text-secondary)]" />
//                     )}
//                   </div>
//                 </td>
//                 <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
//                   <span className="text-sm text-[var(--color-text-primary)]">
//                     {category.name}
//                   </span>
//                 </td>
//                 <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
//                   <span className="inline-flex px-2.5 py-0.5 text-xs font-medium text-[var(--color-text-secondary)]">
//                     {category.product_count ?? 0}
//                   </span>
//                 </td>
//                 <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
//                   <div className="flex items-center gap-2">
//                     <a
//                       href={`/categories/${category.slug}`}
//                       className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors"
//                       target="_blank"
//                       rel="noopener noreferrer"
//                     >
//                       <ExternalLink className="w-4 h-4 text-[var(--color-text-secondary)]" />
//                     </a>
//                     <button className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors">
//                       <MoreHorizontal className="w-4 h-4 text-[var(--color-text-secondary)]" />
//                     </button>
//                     <button
//                       onClick={() => openSingleDeleteModal(category)}
//                       className="p-1.5 hover:bg-red-500/10 rounded-md transition-colors"
//                       aria-label={`Delete category ${category.name}`}
//                     >
//                       <Trash2 className="w-4 h-4 text-red-500" />
//                     </button>
//                   </div>
//                 </td>
//               </tr>
//             ))}
//             {categories.length === 0 && (
//               <tr>
//                 <td
//                   colSpan={5}
//                   className="px-4 py-16 text-center text-[var(--color-text-muted)] border-b border-[var(--color-border-default)]"
//                 >
//                   <EmptyState />
//                 </td>
//               </tr>
//             )}
//           </tbody>
//         </table>
//       </div>

//       <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-strong)] gap-4">
//         {/* Items per page selector */}
//         <div className="flex items-center gap-2">
//           <span className="text-sm text-[var(--color-text-secondary)]">
//             Items per page:
//           </span>
//           <select
//             value={itemsPerPage}
//             onChange={(e) => {
//               const newSize = Number(e.target.value);
//               setItemsPerPage(newSize);
//               setCategoryPage(1);
//             }}
//             className="border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-surface)] rounded-md px-2 py-1 text-sm text-[var(--color-text-primary)]"
//           >
//             <option value={10}>10</option>
//             <option value={20}>20</option>
//             <option value={50}>50</option>
//             <option value={100}>100</option>
//           </select>
//         </div>

//         {/* Pagination controls */}
//         <div className="flex items-center gap-4">
//           <button
//             onClick={() => setCategoryPage((prev) => Math.max(prev - 1, 1))}
//             disabled={categoryPage === 1}
//             className="px-4 py-2 bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] hover:text-[var(--color-text-secondary)] rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             Previous
//           </button>

//           <span className="text-sm text-[var(--color-text-secondary)]">
//             Page {categoryPage} of {totalPages}
//           </span>

//           <button
//             onClick={() =>
//               setCategoryPage((prev) => Math.min(prev + 1, totalPages))
//             }
//             disabled={categoryPage === totalPages}
//             className="px-4 py-2 bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] hover:text-[var(--color-text-secondary)] rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             Next
//           </button>
//         </div>
//       </div>

//       <ConfirmationModal
//         isOpen={!!deleteTarget}
//         onClose={closeDeleteModal}
//         onConfirm={confirmDelete}
//         title={deleteTarget?.kind === "bulk" ? "Delete Categories" : "Delete Category"}
//         description={
//           deleteTarget?.kind === "bulk" ? (
//             <>
//               Are you sure you want to delete{" "}
//               <span className="font-medium text-[var(--color-text-primary)]">
//                 {deleteTarget.ids.length}
//               </span>{" "}
//               {deleteTarget.ids.length === 1 ? "category" : "categories"}? This
//               action is irreversible and cannot be undone.
//             </>
//           ) : (
//             <>
//               Are you sure you want to delete{" "}
//               <span className="font-medium text-[var(--color-text-primary)]">
//                 {deleteTarget?.category.name}
//               </span>
//               ? This action is irreversible and cannot be undone.
//             </>
//           )
//         }
//         confirmText="Delete"
//         cancelText="Cancel"
//         variant="danger"
//         isLoading={isDeleting}
//         error={deleteError}
//         icon={<Trash2 className="w-5 h-5" />}
//       />
//     </div>
//   );
// };

// const EmptyState: React.FC = () => (
//   <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--color-text-muted)]">
//     <Package className="w-8 h-8 opacity-20" />
//     <p className="text-sm">No categories found.</p>
//   </div>
// );

// export default CategoriesTab;

"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Edit, Package, Trash2 } from "lucide-react";
import { Category } from "../types";
import { useToast } from "@/src/context/ToastContext";
import {
  deleteCategoryAction,
  deleteCategoriesBulkAction,
} from "@/src/actions/category.actions";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import PageLoader from "@/src/components/PageLoader";

type DeleteTarget =
  | { kind: "single"; category: Category }
  | { kind: "bulk"; ids: string[] };

// CategoriesTab Component
const CategoriesTab: React.FC<{
  categories: Category[];
  categoryPage: number;
  setCategoryPage: React.Dispatch<React.SetStateAction<number>>;
  categoryTotal: number;
  itemsPerPage: number;
  setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
  loading: boolean;
  error: string | null;
  fetchCategories: () => Promise<void>;
  onEditCategory: (category: Category) => void;
}> = ({
  categories,
  categoryPage,
  setCategoryPage,
  categoryTotal,
  itemsPerPage,
  setItemsPerPage,
  loading,
  error,
  fetchCategories,
  onEditCategory,
}) => {
  const { showToast } = useToast();
  const totalPages = Math.ceil(categoryTotal / itemsPerPage);

  const checkboxClass =
    "h-4 w-4 rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] accent-[var(--color-brand-primary)] cursor-pointer focus:ring-1 focus:ring-[var(--color-brand-primary)] focus:outline-none";

  // Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement>(null);

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const allSelected =
    categories.length > 0 &&
    categories.every((c) => selectedIds.includes(c.id));
  const someSelected =
    categories.some((c) => selectedIds.includes(c.id)) && !allSelected;
  const selectedCount = selectedIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  // --- Selection Handlers ---
  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((x) => x !== id),
    );
  };

  const toggleAll = () => {
    if (allSelected) {
      const pageIds = new Set(categories.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = categories.map((c) => c.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const clearSelection = () => setSelectedIds([]);

  // --- Delete Handlers ---
  const openSingleDeleteModal = (category: Category) => {
    setDeleteError(null);
    setDeleteTarget({ kind: "single", category });
  };

  const openBulkDeleteModal = () => {
    if (selectedIds.length === 0) return;
    setDeleteError(null);
    setDeleteTarget({ kind: "bulk", ids: [...selectedIds] });
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "bulk") {
      handleBulkDelete(deleteTarget.ids);
    } else {
      handleSingleDelete(deleteTarget.category.id);
    }
  };

  const handleSingleDelete = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteCategoryAction(id);
      if (!result.success) {
        setDeleteError(result.error || "Failed to delete category");
        return;
      }
      showToast("Deleted", "Category deleted successfully", "success");
      setDeleteTarget(null);
      await fetchCategories();
    } catch (error: any) {
      setDeleteError(error.message || "Failed to delete category");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteCategoriesBulkAction(ids);
      if (!result.success) {
        setDeleteError(result.error || "Failed to delete categories");
        return;
      }

      if (result.deletedCount && result.deletedCount > 0) {
        showToast(
          "Deleted",
          `${result.deletedCount} ${
            result.deletedCount === 1 ? "category" : "categories"
          } deleted successfully`,
          "success",
        );
      }

      if (result.skipped && result.skipped.length > 0) {
        showToast(
          "Some categories skipped",
          `${result.skipped.map((s) => s.name).join(", ")} still have products and were not deleted.`,
          "warning",
        );
      }

      setDeleteTarget(null);
      setSelectedIds(result.skipped?.map((s) => s.id) || []);
      await fetchCategories();
    } catch (error: any) {
      setDeleteError(error.message || "Failed to delete categories");
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading categories..." className="min-h-[60vh]" />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
          <Package className="h-6 w-6 text-[var(--color-danger)]" />
        </div>
        <div>
          <p className="text-[var(--color-text-primary)] font-medium mb-1">
            Couldn&apos;t load categories
          </p>
          <p className="text-[var(--color-text-secondary)] text-sm">{error}</p>
        </div>
        <button
          onClick={fetchCategories}
          className="px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Bulk Selection Toolbar */}
      {selectedCount > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)]">
          <span className="text-sm text-[var(--color-text-secondary)]">
            <span className="font-medium text-[var(--color-text-primary)]">
              {selectedCount}
            </span>{" "}
            {selectedCount === 1 ? "category selected" : "categories selected"}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={clearSelection}
              disabled={isDeleting}
              className="px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors disabled:opacity-50"
            >
              Clear
            </button>
            <button
              onClick={openBulkDeleteModal}
              disabled={isDeleting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bulk Delete
            </button>
          </div>
        </div>
      )}

      {/* Mobile List View */}
      <div className="md:hidden divide-y divide-[var(--color-border-strong)]">
        {categories.length === 0 ? (
          <EmptyState />
        ) : (
          categories.map((category) => (
            <div key={category.id} className="flex items-center gap-3 px-4 py-4">
              <input
                type="checkbox"
                checked={selectedIds.includes(category.id)}
                onChange={(e) => toggleRow(category.id, e.target.checked)}
                aria-label={`Select ${category.name}`}
                className={checkboxClass}
              />
              <div className="flex-1 flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-lg flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] overflow-hidden">
                  {category.image ? (
                    <img
                      src={`${category.image}`}
                      alt={category.name}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  ) : (
                    <Package className="w-6 h-6 text-[var(--color-text-secondary)]" />
                  )}
                </div>
                <div className="text-xs min-w-0">
                  <p className="font-medium text-[var(--color-text-primary)] truncate">
                    {category.name}
                  </p>
                  <p className="text-[var(--color-text-secondary)]">
                    {category.product_count ?? 0} items
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <a
                  href={`/categories/${category.slug}`}
                  className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View category ${category.name}`}
                >
                  <ExternalLink className="w-4 h-4 text-[var(--color-text-secondary)]" />
                </a>
                <button
                  onClick={() => onEditCategory(category)}
                  className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors"
                  aria-label={`Edit category ${category.name}`}
                >
                  <Edit className="w-4 h-4 text-[var(--color-text-secondary)]" />
                </button>
                <button
                  onClick={() => openSingleDeleteModal(category)}
                  className="p-1.5 hover:bg-red-500/10 rounded-md transition-colors"
                  aria-label={`Delete category ${category.name}`}
                >
                  <Trash2 className="w-4 h-4 text-red-500" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto flex-1 bg-[var(--color-bg-primary)]">
        <table className="w-full min-w-[800px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="sticky left-0 z-30 w-12 px-4 py-3 text-left bg-[var(--color-bg-secondary)] border-b border-r border-[var(--color-border-default)]">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all categories"
                  className={checkboxClass}
                />
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Image
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Category
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Items
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Link
              </th>
              <th className="text-right py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="text-[var(--color-text-secondary)]">
            {categories.map((category) => (
              <tr
                key={category.id}
                className="group hover:bg-[var(--color-bg-surface)] transition-colors"
              >
                <td className="sticky left-0 z-20 w-12 px-4 py-4 bg-[var(--color-bg-primary)] group-hover:bg-[var(--color-bg-surface)] border-b border-r border-[var(--color-border-default)]">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(category.id)}
                    onChange={(e) => toggleRow(category.id, e.target.checked)}
                    aria-label={`Select ${category.name}`}
                    className={checkboxClass}
                  />
                </td>
                <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                  <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]">
                    {category.image ? (
                      <img
                        src={`${category.image}`}
                        alt={category.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-5 h-5 text-[var(--color-text-secondary)]" />
                    )}
                  </div>
                </td>
                <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                  <span className="text-sm font-medium text-[var(--color-text-primary)]">
                    {category.name}
                  </span>
                </td>
                <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                  <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                    {category.product_count ?? 0}
                  </span>
                </td>

                {/* Separated Link Column */}
                <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                  <a
                    href={`/categories/${category.slug}`}
                    className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors inline-flex"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View category ${category.name}`}
                  >
                    <ExternalLink className="w-4 h-4 text-[var(--color-text-secondary)]" />
                  </a>
                </td>

                {/* Separated Actions Column (Edit & Delete) */}
                <td className="px-4 py-4 border-b border-[var(--color-border-default)] text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onEditCategory(category)}
                      className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors text-[var(--color-text-secondary)]"
                      aria-label={`Edit category ${category.name}`}
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openSingleDeleteModal(category)}
                      className="p-1.5 hover:bg-red-500/10 rounded-md transition-colors text-red-500"
                      aria-label={`Delete category ${category.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {categories.length === 0 && (
              <tr>
                {/* Updated colSpan to 6 to match new column count */}
                <td
                  colSpan={6}
                  className="px-4 py-16 text-center text-[var(--color-text-muted)] border-b border-[var(--color-border-default)]"
                >
                  <EmptyState />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)] gap-4">
        {/* Items per page selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-secondary)]">
            Items per page:
          </span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              const newSize = Number(e.target.value);
              setItemsPerPage(newSize);
              setCategoryPage(1);
            }}
            className="border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand-primary)]"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>

        {/* Pagination controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCategoryPage((prev) => Math.max(prev - 1, 1))}
            disabled={categoryPage === 1}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>

          <span className="text-xs text-[var(--color-text-secondary)] px-2">
            Page{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {categoryPage}
            </span>{" "}
            of{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {totalPages || 1}
            </span>
          </span>

          <button
            onClick={() =>
              setCategoryPage((prev) => Math.min(prev + 1, totalPages))
            }
            disabled={categoryPage === totalPages || totalPages === 0}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title={
          deleteTarget?.kind === "bulk"
            ? "Delete Categories"
            : "Delete Category"
        }
        description={
          deleteTarget?.kind === "bulk" ? (
            <>
              Are you sure you want to delete{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {deleteTarget.ids.length}
              </span>{" "}
              {deleteTarget.ids.length === 1 ? "category" : "categories"}? This
              action is irreversible and cannot be undone.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {deleteTarget?.category.name}
              </span>
              ? This action is irreversible and cannot be undone.
            </>
          )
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

const EmptyState: React.FC = () => (
  <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--color-text-muted)]">
    <Package className="w-8 h-8 opacity-20" />
    <p className="text-sm">No categories found.</p>
  </div>
);

export default CategoriesTab;

// "use client";

// import React from "react";
// import { Loader2, Package, Trash2 } from "lucide-react";

// import { Product, ProductImage } from "../types";
// import ProductActions from "./ProductActions";

// // ProductsTab Component
// const ProductsTab: React.FC<{
//   products: Product[];
//   selectedProducts: string[];
//   setSelectedProducts: React.Dispatch<React.SetStateAction<string[]>>;
//   productPage: number;
//   setProductPage: React.Dispatch<React.SetStateAction<number>>;
//   productTotal: number;
//   itemsPerPage: number;
//   setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
//   isDeleting: boolean;
//   handleDelete: (input: Product | string[]) => Promise<void>;
//   handleDuplicate: (product: Product) => Promise<void>;
//   setProductToDelete: React.Dispatch<React.SetStateAction<Product | null>>;
//   setIsDeleteModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
//   setProductToEdit: React.Dispatch<React.SetStateAction<Product | null>>;
//   setIsEditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
//   loading: boolean;
//   error: string | null;
//   fetchProducts: () => Promise<void>;
//   formatPrice: (price: number, currency: string) => string;
//   getThumbnail: (images: ProductImage[]) => string | null;
// }> = ({
//   products,
//   selectedProducts,
//   setSelectedProducts,
//   productPage,
//   setProductPage,
//   productTotal,
//   itemsPerPage,
//   setItemsPerPage,
//   isDeleting,
//   handleDelete,
//   handleDuplicate,
//   setProductToDelete,
//   setIsDeleteModalOpen,
//   setProductToEdit,
//   setIsEditModalOpen,
//   loading,
//   error,
//   fetchProducts,
//   formatPrice,
//   getThumbnail,
// }) => {
//   const toggleCheckAll = () => {
//     if (selectedProducts.length === products.length) {
//       setSelectedProducts([]);
//     } else {
//       setSelectedProducts(products.map((product) => product.id));
//     }
//   };

//   const totalPages = Math.ceil(productTotal / itemsPerPage);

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
//       <div className="p-12 text-center flex flex-col items-center justify-center h-64">
//         <p className="text-red-500 mb-4">Error: {error}</p>
//         <button
//           onClick={fetchProducts}
//           className="px-4 py-2 bg-[var(--color-brand-primary)] text-white rounded-lg hover:bg-[var(--color-brand-hover)] transition-colors"
//         >
//           Retry
//         </button>
//       </div>
//     );
//   }

//   return (
//     <div className="h-full flex flex-col">
//       {/* Mobile List View */}
//       <div className="md:hidden divide-y divide-[var(--color-border-default)] px-4 bg-[var(--color-bg-primary)]">
//         <div className="flex items-center justify-between py-4 sticky top-0 bg-[var(--color-bg-primary)] z-10 border-b border-[var(--color-border-default)]">
//           <div className="flex items-center gap-3">
//             <input
//               type="checkbox"
//               checked={
//                 selectedProducts.length === products.length &&
//                 products.length > 0
//               }
//               onChange={toggleCheckAll}
//               className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)]"
//             />
//             <span className="text-sm font-medium text-[var(--color-text-primary)]">
//               Select All
//             </span>
//           </div>
//           {selectedProducts.length > 0 && (
//             <button
//               onClick={() => handleDelete(selectedProducts)}
//               disabled={isDeleting}
//               className="flex items-center gap-2 px-3 py-1 text-red-500 hover:bg-red-50 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
//             >
//               <Trash2 className="w-4 h-4" />
//               Delete ({selectedProducts.length})
//             </button>
//           )}
//         </div>

//         {products.map((product) => (
//           <div
//             key={product.id}
//             className="flex items-center justify-between py-4"
//           >
//             <div className="flex items-center gap-3">
//               <input
//                 type="checkbox"
//                 checked={selectedProducts.includes(product.id)}
//                 onChange={(e) => {
//                   setSelectedProducts((prev) =>
//                     e.target.checked
//                       ? [...prev, product.id]
//                       : prev.filter((id) => id !== product.id),
//                   );
//                 }}
//                 className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)]"
//               />
//               <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-lg flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)]">
//                 {getThumbnail(product.images) ? (
//                   <img
//                     src={getThumbnail(product.images)!}
//                     alt={product.name}
//                     className="w-full h-full object-cover rounded-lg"
//                   />
//                 ) : (
//                   <Package className="w-6 h-6 text-[var(--color-text-secondary)]" />
//                 )}
//               </div>
//               <div className="text-xs">
//                 <p className="font-medium text-[var(--color-text-primary)]">
//                   {product.name}
//                 </p>
//                 <p className="text-[var(--color-text-secondary)]">
//                   {formatPrice(parseFloat(String(product.price)), "NGN")}
//                 </p>
//               </div>
//             </div>

//             <div className="flex flex-col items-end gap-2">
//               <ProductActions
//                 product={product}
//                 variant="mobile"
//                 onDelete={handleDelete}
//                 onDuplicate={handleDuplicate}
//                 onOpenDeleteModal={(product) => {
//                   setProductToDelete(product);
//                   setIsDeleteModalOpen(true);
//                 }}
//                 onOpenEditModal={(product) => {
//                   setProductToEdit(product);
//                   setIsEditModalOpen(true);
//                 }}
//               />
//               <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
//                 Qty: {product.quantity}
//               </span>
//             </div>
//           </div>
//         ))}
//       </div>

//       {/* Desktop Table View */}
//       <div className="hidden md:block overflow-x-auto flex-1 bg-[var(--color-bg-primary)]">
//         <table className="w-full min-w-[800px] border-collapse">
//           <thead className="sticky top-0 z-10 bg-[var(--color-bg-secondary)] shadow-sm">
//             <tr>
//               <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)] w-12">
//                 <input
//                   type="checkbox"
//                   checked={
//                     selectedProducts.length === products.length &&
//                     products.length > 0
//                   }
//                   onChange={toggleCheckAll}
//                   className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] cursor-pointer"
//                 />
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
//                 Item
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
//                 Quantity
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
//                 Price
//               </th>
//               <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
//                 Options
//               </th>
//               <th className="py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-right text-[var(--color-text-primary)]">
//                 {selectedProducts.length > 0 ? (
//                   <div className="flex justify-end">
//                     <button
//                       onClick={() => handleDelete(selectedProducts)}
//                       disabled={isDeleting}
//                       className="flex items-center gap-2 px-3 py-1 text-red-500 hover:bg-red-50 rounded-md text-xs font-medium transition-colors disabled:opacity-50"
//                     >
//                       <Trash2 className="w-3 h-3" />
//                       Delete ({selectedProducts.length})
//                     </button>
//                   </div>
//                 ) : (
//                   "Actions"
//                 )}
//               </th>
//             </tr>
//           </thead>
//           <tbody className="divide-y divide-[var(--color-border-default)] text-[var(--color-text-secondary)]">
//             {products.map((product) => (
//               <tr
//                 key={product.id}
//                 className="hover:bg-[var(--color-bg-surface)] group"
//               >
//                 <td className="px-4 py-3">
//                   <input
//                     type="checkbox"
//                     checked={selectedProducts.includes(product.id)}
//                     onChange={(e) => {
//                       setSelectedProducts((prev) =>
//                         e.target.checked
//                           ? [...prev, product.id]
//                           : prev.filter((id) => id !== product.id),
//                       );
//                     }}
//                     className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] cursor-pointer"
//                   />
//                 </td>
//                 <td className="px-4 py-3">
//                   <div className="flex items-center gap-3">
//                     <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]">
//                       {getThumbnail(product.images) ? (
//                         <img
//                           src={getThumbnail(product.images)!}
//                           alt={product.name}
//                           className="w-full h-full object-cover"
//                         />
//                       ) : (
//                         <Package className="w-5 h-5 text-[var(--color-text-secondary)]" />
//                       )}
//                     </div>
//                     <span className="text-sm font-medium text-[var(--color-text-primary)]">
//                       {product.name}
//                     </span>
//                   </div>
//                 </td>
//                 <td className="px-4 py-3">
//                   <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)]">
//                     {product.quantity}
//                   </span>
//                 </td>
//                 <td className="px-4 py-3">
//                   <span className="text-sm">
//                     {formatPrice(parseFloat(String(product.price)), "NGN")}
//                   </span>
//                 </td>
//                 <td className="px-4 py-3">
//                   <span className="text-xs text-[var(--color-text-secondary)]">
//                     {product.options && product.options.length > 0 ? (
//                       product.options
//                         .map((opt) => opt.options.join(", "))
//                         .join("; ")
//                     ) : (
//                       <span className="text-[var(--color-text-muted)]">-</span>
//                     )}
//                   </span>
//                 </td>

//                 <td className="px-4 py-3">
//                   <ProductActions
//                     product={product}
//                     variant="desktop"
//                     onDelete={handleDelete}
//                     onDuplicate={handleDuplicate}
//                     onOpenDeleteModal={(product) => {
//                       setProductToDelete(product);
//                       setIsDeleteModalOpen(true);
//                     }}
//                     onOpenEditModal={(product) => {
//                       setProductToEdit(product);
//                       setIsEditModalOpen(true);
//                     }}
//                   />
//                 </td>
//               </tr>
//             ))}
//             {products.length === 0 && (
//               <tr>
//                 <td
//                   colSpan={6}
//                   className="py-12 text-center text-[var(--color-text-muted)]"
//                 >
//                   <div className="flex flex-col items-center gap-2">
//                     <Package className="w-8 h-8 opacity-20" />
//                     <p>No products found.</p>
//                   </div>
//                 </td>
//               </tr>
//             )}
//           </tbody>
//         </table>
//       </div>

//       {/* Pagination Footer */}
//       <div className="flex-none flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)] gap-4">
//         <div className="flex items-center gap-2">
//           <span className="text-xs text-[var(--color-text-secondary)]">
//             Rows per page:
//           </span>
//           <select
//             value={itemsPerPage}
//             onChange={(e) => {
//               const newSize = Number(e.target.value);
//               setItemsPerPage(newSize);
//               setProductPage(1);
//             }}
//             className="border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand-primary)]"
//           >
//             <option value={10}>10</option>
//             <option value={20}>20</option>
//             <option value={50}>50</option>
//             <option value={100}>100</option>
//           </select>
//         </div>

//         <div className="flex items-center gap-2">
//           <button
//             onClick={() => setProductPage((prev) => Math.max(prev - 1, 1))}
//             disabled={productPage === 1}
//             className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             Previous
//           </button>

//           <span className="text-xs text-[var(--color-text-secondary)] px-2">
//             Page{" "}
//             <span className="font-medium text-[var(--color-text-primary)]">
//               {productPage}
//             </span>{" "}
//             of{" "}
//             <span className="font-medium text-[var(--color-text-primary)]">
//               {totalPages || 1}
//             </span>
//           </span>

//           <button
//             onClick={() =>
//               setProductPage((prev) => Math.min(prev + 1, totalPages))
//             }
//             disabled={productPage === totalPages || totalPages === 0}
//             className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             Next
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default ProductsTab;




"use client";

import React from "react";
import { AlertTriangle, Package, Trash2 } from "lucide-react";

import { Product, ProductImage, ProductOption } from "../types";
import ProductActions from "./ProductActions";
import PageLoader from "@/src/components/PageLoader";

// ProductsTab Component
const ProductsTab: React.FC<{
  products: Product[];
  selectedProducts: string[];
  setSelectedProducts: React.Dispatch<React.SetStateAction<string[]>>;
  productPage: number;
  setProductPage: React.Dispatch<React.SetStateAction<number>>;
  productTotal: number;
  itemsPerPage: number;
  setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
  isDeleting: boolean;
  handleDelete: (input: Product | string[]) => Promise<void>;
  handleDuplicate: (product: Product) => Promise<void>;
  setProductToDelete: React.Dispatch<React.SetStateAction<Product | null>>;
  setIsDeleteModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setProductToEdit: React.Dispatch<React.SetStateAction<Product | null>>;
  setIsEditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  loading: boolean;
  error: string | null;
  fetchProducts: () => Promise<void>;
  formatPrice: (price: number | string, currency: string) => string;
  getThumbnail: (images: ProductImage[]) => string | null;
}> = ({
  products,
  selectedProducts,
  setSelectedProducts,
  productPage,
  setProductPage,
  productTotal,
  itemsPerPage,
  setItemsPerPage,
  isDeleting,
  handleDelete,
  handleDuplicate,
  setProductToDelete,
  setIsDeleteModalOpen,
  setProductToEdit,
  setIsEditModalOpen,
  loading,
  error,
  fetchProducts,
  formatPrice,
  getThumbnail,
}) => {
  const toggleCheckAll = () => {
    if (selectedProducts.length === products.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(products.map((product) => product.id));
    }
  };

  const totalPages = Math.ceil(productTotal / itemsPerPage);
  const allSelected = selectedProducts.length === products.length && products.length > 0;

  const countOptions = (options: ProductOption[]) =>
    options.reduce((sum, opt) => sum + (opt.options?.length || 0), 0);

  const handleRowSelect = (productId: string, checked: boolean) => {
    setSelectedProducts((prev) =>
      checked ? [...prev, productId] : prev.filter((id) => id !== productId),
    );
  };

  if (loading) {
    // Reuses the shared app-wide loader for a consistent loading experience.
    return <PageLoader message="Loading products..." className="min-h-[60vh]" />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
          <AlertTriangle className="h-6 w-6 text-red-500" />
        </div>
        <div>
          <p className="text-[var(--color-text-primary)] font-medium mb-1">
            Couldn&apos;t load products
          </p>
          <p className="text-[var(--color-text-secondary)] text-sm">{error}</p>
        </div>
        <button
          onClick={fetchProducts}
          className="px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Mobile List View */}
      <div className="md:hidden divide-y divide-[var(--color-border-default)] px-4 bg-[var(--color-bg-primary)]">
        <div className="flex items-center justify-between py-4 sticky top-0 bg-[var(--color-bg-primary)] z-10 border-b border-[var(--color-border-default)]">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleCheckAll}
              className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)]"
            />
            <span className="text-sm font-medium text-[var(--color-text-primary)]">
              Select All
            </span>
          </label>
          {selectedProducts.length > 0 && (
            <button
              onClick={() => handleDelete(selectedProducts)}
              disabled={isDeleting}
              className="flex items-center gap-2 px-3 py-1 text-red-500 hover:bg-red-50 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              Delete ({selectedProducts.length})
            </button>
          )}
        </div>

        {products.length === 0 ? (
          <EmptyState />
        ) : (
          products.map((product) => {
            const thumbnail = getThumbnail(product.images);
            return (
              <div key={product.id} className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedProducts.includes(product.id)}
                    onChange={(e) => handleRowSelect(product.id, e.target.checked)}
                    className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] flex-shrink-0"
                  />
                  <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-lg flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] overflow-hidden">
                    {thumbnail ? (
                      <img
                        src={thumbnail}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-[var(--color-text-secondary)]" />
                    )}
                  </div>
                  <div className="text-xs min-w-0">
                    <p className="font-medium text-[var(--color-text-primary)] truncate">
                      {product.name}
                    </p>
                    <p className="text-[var(--color-text-secondary)]">
                      {formatPrice(product.price, "NGN")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <ProductActions
                    product={product}
                    variant="mobile"
                    onDelete={handleDelete}
                    onDuplicate={handleDuplicate}
                    onOpenDeleteModal={(product) => {
                      setProductToDelete(product);
                      setIsDeleteModalOpen(true);
                    }}
                    onOpenEditModal={(product) => {
                      setProductToEdit(product);
                      setIsEditModalOpen(true);
                    }}
                  />
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                      Qty: {product.quantity}
                    </span>
                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                      Options: {countOptions(product.options)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto flex-1 bg-[var(--color-bg-primary)]">
        <table className="w-full min-w-[800px] border-collapse">
          <thead className="sticky top-0 z-10 bg-[var(--color-bg-secondary)] shadow-sm">
            <tr>
              <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)] w-12">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleCheckAll}
                  className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] cursor-pointer"
                />
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
                Item
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
                Quantity
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
                Price
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-[var(--color-text-primary)]">
                Options
              </th>
              <th className="py-3 text-xs px-4 font-medium border-b border-[var(--color-border-default)] uppercase tracking-wider text-right text-[var(--color-text-primary)]">
                {selectedProducts.length > 0 ? (
                  <div className="flex justify-end">
                    <button
                      onClick={() => handleDelete(selectedProducts)}
                      disabled={isDeleting}
                      className="flex items-center gap-2 px-3 py-1 text-red-500 hover:bg-red-50 rounded-md text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete ({selectedProducts.length})
                    </button>
                  </div>
                ) : (
                  "Actions"
                )}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border-default)] text-[var(--color-text-secondary)]">
            {products.map((product) => {
              const thumbnail = getThumbnail(product.images);
              return (
                <tr key={product.id} className="hover:bg-[var(--color-bg-surface)] group">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedProducts.includes(product.id)}
                      onChange={(e) => handleRowSelect(product.id, e.target.checked)}
                      className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] cursor-pointer"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]">
                        {thumbnail ? (
                          <img
                            src={thumbnail}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-[var(--color-text-secondary)]" />
                        )}
                      </div>
                      <span className="text-sm font-medium text-[var(--color-text-primary)]">
                        {product.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)]">
                      {product.quantity}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-sm">{formatPrice(product.price, "NGN")}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)]">
                      {countOptions(product.options)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <ProductActions
                      product={product}
                      variant="desktop"
                      onDelete={handleDelete}
                      onDuplicate={handleDuplicate}
                      onOpenDeleteModal={(product) => {
                        setProductToDelete(product);
                        setIsDeleteModalOpen(true);
                      }}
                      onOpenEditModal={(product) => {
                        setProductToEdit(product);
                        setIsEditModalOpen(true);
                      }}
                    />
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="py-16">
                  <EmptyState />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex-none flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)] gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-secondary)]">Rows per page:</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              const newSize = Number(e.target.value);
              setItemsPerPage(newSize);
              setProductPage(1);
            }}
            className="border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand-primary)]"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setProductPage((prev) => Math.max(prev - 1, 1))}
            disabled={productPage === 1}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>

          <span className="text-xs text-[var(--color-text-secondary)] px-2">
            Page <span className="font-medium text-[var(--color-text-primary)]">{productPage}</span>{" "}
            of{" "}
            <span className="font-medium text-[var(--color-text-primary)]">{totalPages || 1}</span>
          </span>

          <button
            onClick={() => setProductPage((prev) => Math.min(prev + 1, totalPages))}
            disabled={productPage === totalPages || totalPages === 0}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};

const EmptyState: React.FC = () => (
  <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--color-text-muted)]">
    <Package className="w-8 h-8 opacity-20" />
    <p className="text-sm">No products found.</p>
  </div>
);

export default ProductsTab;
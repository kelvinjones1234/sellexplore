// "use client";

// import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
// import {
//   MoreHorizontal,
//   ExternalLink,
//   Link as LinkIcon,
//   Edit,
//   Trash2,
//   Copy,
//   Star,
// } from "@/src/components/icons";

// import { Product } from "../types";

// interface ProductActionsProps {
//   product: Product;
//   variant: "mobile" | "desktop";
//   onDelete: (input: Product | string[]) => Promise<void>; // Updated from number[] to string[]
//   onDuplicate: (product: Product) => Promise<void>;
//   onOpenDeleteModal: (product: Product) => void;
//   onOpenEditModal: (product: Product) => void;
// }

// const MENU_WIDTH = 224;
// const MENU_MARGIN = 8;

// interface MenuPosition {
//   top: number;
//   left: number;
// }

// const ProductActions = ({
//   product,
//   variant,
//   onDelete, // Destructure here
//   onDuplicate,
//   onOpenDeleteModal,
//   onOpenEditModal,
// }: ProductActionsProps) => {
//   const [isMenuOpen, setIsMenuOpen] = useState(false);
//   const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
//   const menuRef = useRef<HTMLDivElement>(null);
//   const buttonRef = useRef<HTMLButtonElement>(null);
//   const menuElRef = useRef<HTMLDivElement>(null);

//   useEffect(() => {
//     const handleClickOutside = (event: MouseEvent) => {
//       if (
//         menuRef.current &&
//         !menuRef.current.contains(event.target as Node) &&
//         buttonRef.current &&
//         !buttonRef.current.contains(event.target as Node)
//       ) {
//         setIsMenuOpen(false);
//       }
//     };
//     document.addEventListener("mousedown", handleClickOutside);
//     return () => document.removeEventListener("mousedown", handleClickOutside);
//   }, []);

//   // Close the menu on scroll / resize so it never ends up detached from its row
//   useEffect(() => {
//     if (!isMenuOpen) return;
//     const close = () => setIsMenuOpen(false);
//     window.addEventListener("scroll", close, true);
//     window.addEventListener("resize", close);
//     return () => {
//       window.removeEventListener("scroll", close, true);
//       window.removeEventListener("resize", close);
//     };
//   }, [isMenuOpen]);

//   const toggleMenu = () => {
//     if (isMenuOpen) {
//       setIsMenuOpen(false);
//       return;
//     }
//     const rect = buttonRef.current?.getBoundingClientRect();
//     if (!rect) return;

//     setIsMenuOpen(true);
//     // Initial estimate; corrected below once the real height is known.
//     const estimatedHeight = variant === "mobile" ? 340 : 180;
//     const openUp = rect.top >= estimatedHeight + MENU_MARGIN;
//     setMenuPosition({
//       left: Math.max(MENU_MARGIN, rect.right - MENU_WIDTH),
//       top: openUp ? rect.top - estimatedHeight - MENU_MARGIN : rect.bottom + MENU_MARGIN,
//     });
//   };

//   // Measure the actual menu height and clamp it inside the viewport.
//   useLayoutEffect(() => {
//     if (!isMenuOpen || !menuElRef.current || !buttonRef.current) return;
//     const menuHeight = menuElRef.current.offsetHeight;
//     const rect = buttonRef.current.getBoundingClientRect();

//     const left = Math.max(
//       MENU_MARGIN,
//       Math.min(window.innerWidth - MENU_WIDTH - MENU_MARGIN, rect.right - MENU_WIDTH),
//     );

//     let openUp = rect.top >= rect.bottom + menuHeight + MENU_MARGIN * 2;
//     if (openUp && rect.top < menuHeight + MENU_MARGIN) openUp = false;
//     if (!openUp && window.innerHeight - rect.bottom < menuHeight + MENU_MARGIN) {
//       openUp = true;
//     }

//     const top = openUp
//       ? Math.max(MENU_MARGIN, rect.top - menuHeight - MENU_MARGIN)
//       : rect.bottom + MENU_MARGIN;

//     setMenuPosition({ top, left });
//   }, [isMenuOpen]);

//   const [isAvailable, setIsAvailable] = useState(product.availability);
//   const toggleAvailability = () => {
//     setIsAvailable(!isAvailable);
//     console.log(`Toggled availability for ${product.name}`);
//   };

//   const handleEdit = () => {
//     onOpenEditModal(product);
//     setIsMenuOpen(false);
//   };

//   const handleDelete = () => {
//     onOpenDeleteModal(product);
//     setIsMenuOpen(false);
//   };

//   const handleDuplicate = () => {
//     onDuplicate(product);
//     setIsMenuOpen(false);
//   };

//   const mobileMenuContent = (
//     <>
//       <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors">
//         <Star className="w-4 h-4" /> Feature Item
//       </button>
//       <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors">
//         <LinkIcon className="w-4 h-4" /> Copy Link
//       </button>
//       <button
//         onClick={handleEdit}
//         className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors"
//       >
//         <Edit className="w-4 h-4" /> Edit Item
//       </button>
//       {/* WIRED UP DUPLICATE BUTTON */}
//       <button
//         onClick={handleDuplicate}
//         className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors"
//       >
//         <Copy className="w-4 h-4" /> Duplicate Item
//       </button>
//       <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors">
//         <ExternalLink className="w-4 h-4" /> Share Item
//       </button>
//       <div className="border-t border-[var(--color-border-default)] my-1" />
//       <button
//         onClick={handleDelete}
//         className="w-full flex items-center gap-3 px-3 py-2 text-left text-red-500 hover:bg-red-50 rounded-lg text-sm font-medium transition-colors"
//       >
//         <Trash2 className="w-4 h-4" /> Delete Item
//       </button>
//       <div className="border-t border-[var(--color-border-default)] my-1" />

//       <div className="flex items-center justify-between p-4 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border-default)] gap-4">
//         <div className="flex-1">
//           <h4 className="font-medium text-[var(--color-heading)]">Available</h4>
//         </div>

//         <button
//           type="button"
//           onClick={toggleAvailability}
//           className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
//             isAvailable
//               ? "bg-[var(--color-brand-primary)]"
//               : "bg-[var(--color-border-default)]"
//           }`}
//         >
//           <span
//             className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
//               isAvailable ? "translate-x-6" : "translate-x-1"
//             }`}
//           />
//         </button>
//       </div>
//     </>
//   );

//   const desktopMoreMenuContent = (
//     <>
//       <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm font-medium transition-colors">
//         <Star className="w-4 h-4" /> Feature Item
//       </button>
//       <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm font-medium transition-colors">
//         <LinkIcon className="w-4 h-4" /> Copy Link
//       </button>
//       <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm font-medium transition-colors">
//         <ExternalLink className="w-4 h-4" /> Share Item
//       </button>
//     </>
//   );

//   const menuContainer = (content: React.ReactNode) =>
//     isMenuOpen && menuPosition ? (
//       <div
//         ref={menuElRef}
//         className="fixed z-50 w-56 bg-[var(--color-bg-primary)] rounded-xl shadow-lg border border-[var(--color-border-default)] p-2"
//         style={{ top: menuPosition.top, left: menuPosition.left }}
//       >
//         <div className="space-y-1">{content}</div>
//       </div>
//     ) : null;

//   if (variant === "mobile") {
//     return (
//       <div className="relative" ref={menuRef}>
//         <button
//           ref={buttonRef}
//           onClick={toggleMenu}
//           className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
//         >
//           <MoreHorizontal className="w-5 h-5 text-[var(--color-text-secondary)]" />
//         </button>
//         {menuContainer(mobileMenuContent)}
//       </div>
//     );
//   }

//   return (
//     <div className="flex items-center justify-end gap-1" ref={menuRef}>
//       <button
//         title="Edit"
//         onClick={handleEdit}
//         className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
//       >
//         <Edit className="w-4 h-4 text-[var(--color-text-secondary)]" />
//       </button>
//       {/* WIRED UP DUPLICATE BUTTON */}
//       <button
//         title="Duplicate"
//         onClick={handleDuplicate}
//         className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
//       >
//         <Copy className="w-4 h-4 text-[var(--color-text-secondary)]" />
//       </button>
//       <button
//         title="Delete"
//         onClick={handleDelete}
//         className="p-2 hover:bg-red-50 rounded-full transition-colors"
//       >
//         <Trash2 className="w-4 h-4 text-red-500" />
//       </button>
//       <div className="relative">
//         <button
//           ref={buttonRef}
//           onClick={toggleMenu}
//           title="More actions"
//           className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
//         >
//           <MoreHorizontal className="w-5 h-5 text-[var(--color-text-secondary)]" />
//         </button>
//         {menuContainer(desktopMoreMenuContent)}
//       </div>
//     </div>
//   );
// };

// export default ProductActions;




"use client";

import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { CopyIcon, EditIcon, ExternalLinkIcon, LinkIcon, MoreHorizontalIcon, StarIcon, Trash2Icon } from "@/src/components/icons";

import { Product } from "../types";

interface ProductActionsProps {
  product: Product;
  variant: "mobile" | "desktop";
  onDelete: (input: Product | string[]) => Promise<void>;
  onDuplicate: (product: Product) => Promise<void>;
  onOpenDeleteModal: (product: Product) => void;
  onOpenEditModal: (product: Product) => void;
}

const MENU_WIDTH = 224;
const MENU_MARGIN = 8;

interface MenuPosition {
  top: number;
  left: number;
}

const ProductActions = ({
  product,
  variant,
  onDelete,
  onDuplicate,
  onOpenDeleteModal,
  onOpenEditModal,
}: ProductActionsProps) => {
  const [isMounted, setIsMounted] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  // Animation/Portal States
  const [shouldRender, setShouldRender] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuElRef = useRef<HTMLDivElement>(null);

  // Hydration fix for Portals
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Handle Mount/Unmount Animations
  useEffect(() => {
    if (isMenuOpen) {
      setShouldRender(true);
      setIsExiting(false);
    } else if (shouldRender) {
      setIsExiting(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsExiting(false);
      }, 200); // 200ms matches our exit duration
      return () => clearTimeout(timer);
    }
  }, [isMenuOpen, shouldRender]);

  // Click Outside Handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuElRef.current &&
        !menuElRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };
    
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMenuOpen]);

  // Close the menu on scroll / resize so it never ends up detached
  useEffect(() => {
    if (!isMenuOpen) return;
    const close = () => setIsMenuOpen(false);
    
    // Use capture phase for scrolling to catch all scrollable containers
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [isMenuOpen]);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMenuOpen) {
      setIsMenuOpen(false);
      return;
    }
    
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Initial estimate; corrected in useLayoutEffect below
    const estimatedHeight = variant === "mobile" ? 340 : 180;
    const openUp = rect.top >= estimatedHeight + MENU_MARGIN;
    
    setMenuPosition({
      left: Math.max(MENU_MARGIN, rect.right - MENU_WIDTH),
      top: openUp ? rect.top - estimatedHeight - MENU_MARGIN : rect.bottom + MENU_MARGIN,
    });
    
    setIsMenuOpen(true);
  };

  // Exact measurement logic after the portal renders
  useLayoutEffect(() => {
    if (!shouldRender || !menuElRef.current || !buttonRef.current) return;
    
    const menuHeight = menuElRef.current.offsetHeight;
    const rect = buttonRef.current.getBoundingClientRect();

    const left = Math.max(
      MENU_MARGIN,
      Math.min(window.innerWidth - MENU_WIDTH - MENU_MARGIN, rect.right - MENU_WIDTH),
    );

    let openUp = rect.top >= rect.bottom + menuHeight + MENU_MARGIN * 2;
    if (openUp && rect.top < menuHeight + MENU_MARGIN) openUp = false;
    if (!openUp && window.innerHeight - rect.bottom < menuHeight + MENU_MARGIN) {
      openUp = true;
    }

    const top = openUp
      ? Math.max(MENU_MARGIN, rect.top - menuHeight - MENU_MARGIN)
      : rect.bottom + MENU_MARGIN;

    setMenuPosition({ top, left });
  }, [shouldRender]); // Run whenever it mounts into the DOM

  const [isAvailable, setIsAvailable] = useState(product.availability);
  
  const toggleAvailability = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsAvailable(!isAvailable);
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenEditModal(product);
    setIsMenuOpen(false);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenDeleteModal(product);
    setIsMenuOpen(false);
  };

  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDuplicate(product);
    setIsMenuOpen(false);
  };

  // Reusable button styling for the menu items
  const menuBtnClass = "w-full flex items-center gap-[var(--space-3)] px-[var(--space-3)] py-[var(--space-2)] text-left hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)] rounded-[var(--radius-sm)] text-sm text-[var(--color-text-secondary)] transition-colors focus:outline-none focus:bg-[var(--color-bg-secondary)]";

  const mobileMenuContent = (
    <>
      <button className={menuBtnClass}>
        <StarIcon className="w-4 h-4" /> Feature Item
      </button>
      <button className={menuBtnClass}>
        <LinkIcon className="w-4 h-4" /> Copy Link
      </button>
      <button onClick={handleEdit} className={menuBtnClass}>
        <EditIcon className="w-4 h-4" /> Edit Item
      </button>
      <button onClick={handleDuplicate} className={menuBtnClass}>
        <CopyIcon className="w-4 h-4" /> Duplicate Item
      </button>
      <button className={menuBtnClass}>
        <ExternalLinkIcon className="w-4 h-4" /> Share Item
      </button>
      
      <div className="border-t border-[var(--color-border-default)] my-1" />
      
      <button
        onClick={handleDelete}
        className="w-full flex items-center gap-[var(--space-3)] px-[var(--space-3)] py-[var(--space-2)] text-left text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 rounded-[var(--radius-sm)] text-sm font-medium transition-colors focus:outline-none focus:bg-[var(--color-danger)]/10"
      >
        <Trash2Icon className="w-4 h-4" /> Delete Item
      </button>
      
      <div className="border-t border-[var(--color-border-default)] my-1" />

      <div className="flex items-center justify-between p-[var(--space-3)] bg-[var(--color-bg-secondary)] rounded-[var(--radius-md)] border border-[var(--color-border-default)] gap-4 mt-1">
        <div className="flex-1">
          <h4 className="font-medium text-sm text-[var(--color-text-primary)]">Available</h4>
        </div>
        <button
          type="button"
          onClick={toggleAvailability}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--focus-ring-color)] ${
            isAvailable
              ? "bg-[var(--color-success)]"
              : "bg-[var(--color-border-strong)]"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              isAvailable ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>
    </>
  );

  const desktopMoreMenuContent = (
    <>
      <button className={menuBtnClass}>
        <StarIcon className="w-4 h-4" /> Feature Item
      </button>
      <button className={menuBtnClass}>
        <LinkIcon className="w-4 h-4" /> Copy Link
      </button>
      <button className={menuBtnClass}>
        <ExternalLinkIcon className="w-4 h-4" /> Share Item
      </button>
    </>
  );

  // Render the portal
  const menuContainer = (content: React.ReactNode) =>
    isMounted && shouldRender && menuPosition
      ? createPortal(
          <div
            ref={menuElRef}
            className={`
              fixed z-[100] w-56 bg-[var(--color-bg-primary)] 
              rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] 
              border border-[var(--color-border-default)] p-[var(--space-2)]
              transition-all duration-200 ease-out origin-top-right
              ${isExiting ? "opacity-0 scale-95" : "animate-in fade-in zoom-in-95"}
            `}
            style={{ top: menuPosition.top, left: menuPosition.left }}
            onMouseDown={(e) => e.stopPropagation()} // Prevent row click events
          >
            <div className="space-y-0.5">{content}</div>
          </div>,
          document.body
        )
      : null;

  // Reusable classes for row action buttons
  const rowBtnClass = "p-1.5 hover:bg-[var(--color-bg-surface)] rounded-[var(--radius-md)] transition-colors focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--focus-ring-color)]";

  if (variant === "mobile") {
    return (
      <>
        <button
          ref={buttonRef}
          onClick={toggleMenu}
          className={rowBtnClass}
        >
          <MoreHorizontalIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
        </button>
        {menuContainer(mobileMenuContent)}
      </>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        title="Edit"
        onClick={handleEdit}
        className={rowBtnClass}
      >
        <EditIcon className="w-4 h-4 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]" />
      </button>
      
      <button
        title="Duplicate"
        onClick={handleDuplicate}
        className={rowBtnClass}
      >
        <CopyIcon className="w-4 h-4 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]" />
      </button>
      
      <button
        title="Delete"
        onClick={handleDelete}
        className="p-1.5 hover:bg-[var(--color-danger)]/10 rounded-[var(--radius-md)] transition-colors focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--color-danger)]"
      >
        <Trash2Icon className="w-4 h-4 text-[var(--color-danger)]" />
      </button>
      
      <button
        ref={buttonRef}
        onClick={toggleMenu}
        title="More actions"
        className={rowBtnClass}
      >
        <MoreHorizontalIcon className="w-5 h-5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]" />
      </button>
      
      {menuContainer(desktopMoreMenuContent)}
    </div>
  );
};

export default ProductActions;
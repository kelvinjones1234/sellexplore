import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, FileText, Check, Plus, ChevronDown, LayoutTemplate } from "lucide-react";
import BrandSettings from "./utils/BrandSettings";

// --- TYPES ---
type TabType = "templates" | "pages" | "brand" | null;

interface EditorPanelProps {
  activeTab: TabType;
  onClose: () => void;
  activePage: string;
  setActivePage: React.Dispatch<React.SetStateAction<string>>;
}

/* =======================
   SOLID, COMPACT SLIDE-UP WRAPPER
======================= */
export const EditorPanel = ({
  activeTab,
  onClose,
  activePage,
  setActivePage,
}: EditorPanelProps) => {
  // Prevent body scroll when modal is open
  useEffect(() => {
    if (activeTab) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [activeTab]);

  const getPanelContent = () => {
    switch (activeTab) {
      case "pages":
        return {
          title: "Pages & Navigation",
          subtitle: "Manage your site structure",
          component: <PagesSettings activePage={activePage} setActivePage={setActivePage} />,
        };
      case "templates":
        return {
          title: "Store Templates",
          subtitle: "Change the overall look of your store",
          component: <TemplatesSettings />,
        };
      case "brand":
        return {
          title: "Brand & Theme",
          subtitle: "Customize your global styling",
          component: <BrandSettings />,
        };
      default:
        return null;
    }
  };

  const content = getPanelContent();

  return (
    <AnimatePresence>
      {activeTab && content && (
        <>
          {/* 1. Solid Dim Backdrop (No Blur) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-[var(--color-text-primary)]/20 cursor-pointer"
          />

          {/* 2. The Modal Sheet - Solid Background, Tighter UI */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300, mass: 0.8 }}
            className="absolute bottom-0 left-0 right-0 z-50 flex flex-col pointer-events-none"
          >
            <div className="w-full bg-[var(--color-bg-primary)] border-t border-[var(--color-border-default)] shadow-2xl pointer-events-auto flex flex-col overflow-hidden max-h-[80vh] sm:max-h-[50vh] rounded-t-2xl sm:rounded-t-3xl">
              
              {/* Header section - Compact padding */}
              <div className="w-full px-5 pt-4 pb-3 flex items-start justify-between border-b border-[var(--color-border-default)] bg-[var(--color-bg-surface)]">
                <div className="flex flex-col">
                  <h3 className="font-semibold text-[var(--color-text-primary)] text-sm">
                    {content.title}
                  </h3>
                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    {content.subtitle}
                  </span>
                </div>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-md hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              {/* Scrollable Content Body - Tighter padding */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar bg-[var(--color-bg-primary)]">
                <div className="max-w-[1200px] mx-auto">
                  {content.component}
                </div>
              </div>

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

/* =======================
   TAB 1: PAGES SETTINGS
======================= */
const PagesSettings = ({
  activePage,
  setActivePage,
}: {
  activePage: string;
  setActivePage: (val: string) => void;
}) => {
  const pages = [
    { id: "home", name: "Home", path: "/", icon: <FileText size={14} /> },
    { id: "product-detail", name: "Product Detail", path: "/product", icon: <LayoutTemplate size={14} /> },
    { id: "about", name: "About Us", path: "/about", icon: <FileText size={14} /> },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {pages.map((page) => {
        const isActive = activePage === page.id;

        return (
          <div
            key={page.id}
            onClick={() => setActivePage(page.id)}
            className={`group relative flex flex-col p-3 rounded-xl border transition-all cursor-pointer ${
              isActive
                ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/5"
                : "border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)]"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`p-1.5 rounded-md ${isActive ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)]" : "bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]"}`}>
                {page.icon}
              </div>
              {isActive && <Check size={14} className="text-[var(--color-brand-primary)]" strokeWidth={3} />}
            </div>
            
            <div className="flex flex-col">
              <span className={`text-xs font-semibold ${isActive ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]"}`}>
                {page.name}
              </span>
              <span className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
                {page.path}
              </span>
            </div>
          </div>
        );
      })}

      {/* Add New Page Button - Compact */}
      <button className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/5 transition-all min-h-[85px]">
        <Plus size={16} />
        <span className="text-[11px] font-semibold">New Page</span>
      </button>
    </div>
  );
};

/* =======================
   TAB 2: TEMPLATES SETTINGS
======================= */
const TemplatesSettings = () => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {[1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="flex flex-col gap-2 cursor-pointer group">
          <div
            className={`aspect-[4/3] rounded-lg border transition-all ${
              item === 1
                ? "border-[var(--color-brand-primary)] ring-1 ring-[var(--color-brand-primary)]"
                : "border-[var(--color-border-default)] group-hover:border-[var(--color-border-strong)]"
            } bg-[var(--color-bg-surface)] relative overflow-hidden`}
          >
            {/* Minimal Wireframe */}
            <div className="absolute inset-0 flex flex-col gap-1.5 p-3 opacity-30 group-hover:opacity-50 transition-opacity">
              <div className="w-full h-2 bg-[var(--color-border-strong)] rounded-sm" />
              <div className="w-full h-10 bg-[var(--color-border-strong)] rounded-md mt-1" />
              <div className="w-1/2 h-2 bg-[var(--color-border-strong)] rounded-sm mt-auto" />
            </div>
          </div>
          
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-semibold text-[var(--color-text-primary)]">
              {item === 1 ? "Modern Market" : `Template ${item}`}
            </span>
            {item === 1 && (
              <span className="text-[9px] font-bold text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10 px-1.5 py-0.5 rounded uppercase">
                Active
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};




// /* =======================
//    TAB 3: BRAND SETTINGS
// ======================= */
// const BrandSettings = () => {
//   const colors = [
//     "#f97316",
//     "#3b82f6",
//     "#10b981",
//     "#8b5cf6",
//     "#ec4899",
//     "#111827",
//   ];

//   return (
//     <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-12">
//       {/* Colors Section */}
//       <div className="flex flex-col gap-3">
//         <div className="flex flex-col">
//           <h4 className="text-[11px] font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
//             Primary Color
//           </h4>
//         </div>
        
//         <div className="flex flex-wrap gap-2.5">
//           {colors.map((color, idx) => (
//             <button
//               key={idx}
//               className={`relative w-8 h-8 rounded-full border transition-transform hover:scale-110 ${
//                 idx === 0
//                   ? "border-[var(--color-bg-primary)] ring-2 ring-orange-500 scale-110 shadow-sm"
//                   : "border-black/10"
//               }`}
//               style={{ backgroundColor: color }}
//             >
//                {idx === 0 && <Check size={12} className="absolute inset-0 m-auto text-white" strokeWidth={3} />}
//             </button>
//           ))}
//           <button className="w-8 h-8 rounded-full border border-dashed border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-text-muted)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] transition-colors">
//             <Plus size={14} />
//           </button>
//         </div>
//       </div>

//       {/* Typography Section */}
//       <div className="flex flex-col gap-3">
//         <div className="flex flex-col">
//           <h4 className="text-[11px] font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
//             Typography
//           </h4>
//         </div>
        
//         <div className="group p-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] flex justify-between items-center cursor-pointer hover:border-[var(--color-brand-primary)] transition-colors">
//           <div className="flex flex-col gap-1">
//             <div className="flex items-center gap-3">
//                <span className="w-12 text-[10px] font-semibold text-[var(--color-text-muted)]">Heading</span>
//                <span className="text-sm font-serif text-[var(--color-text-primary)]">Playfair Display</span>
//             </div>
//             <div className="flex items-center gap-3">
//                <span className="w-12 text-[10px] font-semibold text-[var(--color-text-muted)]">Body</span>
//                <span className="text-xs font-sans text-[var(--color-text-secondary)]">Inter Regular</span>
//             </div>
//           </div>
//           <ChevronDown size={16} className="text-[var(--color-text-muted)] group-hover:text-[var(--color-brand-primary)]" />
//         </div>
//       </div>
//     </div>
//   );
// };
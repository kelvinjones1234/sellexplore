// "use client";

// import { useStore } from "zustand";
// import React, { useState, useEffect, useRef } from "react";
// import {
//   ChevronDownIcon,
//   ChevronLeftIcon,
//   FilesIcon,
//   LayoutTemplateIcon,
//   MinusIcon,
//   MonitorIcon,
//   PaletteIcon,
//   PlayIcon,
//   PlusIcon,
//   RedoIcon,
//   SmartphoneIcon,
//   UndoIcon,
// } from "@/src/components/icons";
// import { BuilderRegistry } from "@/src/templates/registry";
// import Link from "next/link";
// import { motion, AnimatePresence } from "framer-motion";
// import BottomMenuButton from "./BottomMenuButton";
// import { EditorPanel } from "./BottomMenuButtonModal";

// import TextEditToolbar from "./TextEditToolbar";
// import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
// import SnapLinesOverlay from "./utils/SnapLinesOverlay";
// import SectionSidebar from "./utils/SectionSidebar";

// // 1. Import the PublishButton we made! (Adjust the path if yours is saved elsewhere)
// import PublishButton from "./PublishButton";
// import { useAutosave, type AutosaveStatus } from "./useAutosave";
// import { getStoreDesignAction } from "@/src/actions/template.actions";
// import { getPageById } from "./pageRegistry";

// // Derive a sensible secondary tone from a chosen hex color (darkens light
// // surfaces, lightens dark surfaces) so the canvas bg/text hierarchy stays
// // readable regardless of the seller's pick.
// function isLightHex(hex: string): boolean {
//   const m = hex.replace("#", "");
//   if (m.length !== 6) return true;
//   const r = parseInt(m.slice(0, 2), 16);
//   const g = parseInt(m.slice(2, 4), 16);
//   const b = parseInt(m.slice(4, 6), 16);
//   return (r * 299 + g * 587 + b * 114) / 1000 > 145;
// }

// type TabType = "templates" | "pages" | "brand" | null;

// interface TemplatebuilderProps {
//   storeId: string;
//   templateId?: string;
//   templateName?: string;
//   storeSlug?: string;
//   storeInfo?: {
//     storeName?: string;
//     description?: string;
//     contactEmail?: string;
//     phone?: string;
//     address?: string;
//     logo?: string;
//   };
//   initialData: {
//     theme: any;
//     layout: any;
//     navigation?: any;
//   };
// }

// export default function Templatebuilder({
//   storeId,
//   templateId,
//   templateName,
//   storeSlug,
//   storeInfo,
//   initialData,
// }: TemplatebuilderProps) {
//   const [isHydrated, setIsHydrated] = useState(false);
//   const [mounted, setMounted] = useState(false);
//   const setInitialState = useBuilderStore((state) => state.setInitialState);
//   const setStoreInfo = useBuilderStore((state) => state.setStoreInfo);
//   const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
//   const [activeTab, setActiveTab] = useState<TabType>("pages");
//   const setActiveBreakpoint = useBuilderStore(
//     (state) => state.setActiveBreakpoint,
//   );

//   // Make the seller's saved store details available to canvases (footer etc.).
//   useEffect(() => {
//     if (storeInfo) setStoreInfo(storeInfo);
//   }, [storeInfo, setStoreInfo]);

//   useEffect(() => {
//     setActiveBreakpoint(device);
//   }, [device, setActiveBreakpoint]);

//   useEffect(() => {
//     setMounted(true);
//   }, []);

//   const [activeTemplate, setActiveTemplate] = useState<string>(
//     templateId || "default-template",
//   );
//   const [activePage, setActivePage] = useState<string>("home");

//   const setSelectedBlockId = useBuilderStore(
//     (state) => state.setSelectedBlockId,
//   );

//   const { undo, redo, pastStates, futureStates } = useStore(
//     useBuilderStore.temporal,
//   );
//   const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
//   const globalBrand = useBuilderStore((state) => state.globalBrand);
//   const workspaceRef = useRef<HTMLDivElement>(null);
//   const [zoom, setZoom] = useState<number | "fit">("fit");
//   const [calculatedZoom, setCalculatedZoom] = useState<number>(100);
//   const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);

//   // Draft autosave: any persisted change is debounced and saved to the
//   // draft columns. PublishButton flushes this before promoting to live.
//   const {
//     status: autosaveStatus,
//     lastSavedAt,
//     flush: flushAutosave,
//     flushIfPending,
//   } = useAutosave({
//     storeId,
//     templateId: activeTemplate,
//     activePage,
//     enabled: isHydrated,
//   });

//   const baseWidth = device === "desktop" ? 1200 : 375;
//   const baseHeight = device === "desktop" ? 2000 : 812;
//   const zoomPresets = [25, 50, 75, 100, 125, 150];

//   // State and ref for dynamic canvas height
//   const [contentHeight, setContentHeight] = useState(baseHeight);
//   const canvasRef = useRef<HTMLDivElement>(null);

//   // Reset height baseline when switching devices
//   useEffect(() => {
//     setContentHeight(baseHeight);
//   }, [baseHeight]);

//   // ResizeObserver lets the content dictate the height, with a 600px fallback
//   useEffect(() => {
//     if (!canvasRef.current) return;
//     const observer = new ResizeObserver((entries) => {
//       for (let entry of entries) {
//         // Use 600px as a sensible minimum so empty canvases don't vanish
//         setContentHeight(Math.max(600, entry.target.scrollHeight));
//       }
//     });
//     observer.observe(canvasRef.current);
//     return () => observer.disconnect();
//   }, []); // Removed baseHeight dependency

//   useEffect(() => {
//     const handleResize = () => {
//       if (!workspaceRef.current) return;
//       const { clientWidth, clientHeight } = workspaceRef.current;
//       const padding = 80;
//       const availWidth = Math.max(clientWidth - padding, 200);

//       if (zoom === "fit") {
//         const zoomW = (availWidth / baseWidth) * 100;
//         setCalculatedZoom(Math.min(Math.floor(zoomW), 100));
//       } else {
//         setCalculatedZoom(zoom);
//       }
//     };

//     handleResize();
//     const observer = new ResizeObserver(() => handleResize());
//     if (workspaceRef.current) observer.observe(workspaceRef.current);

//     return () => observer.disconnect();
//   }, [zoom, device, baseWidth, baseHeight]);

//   useEffect(() => {
//     if (!isHydrated) {
//       // Fallback to empty objects if initialData is null/undefined from the
//       // database. This is the SINGLE hydration entry point: it deeply merges
//       // the saved page layout (content, positions, sizes, elementBounds) into
//       // the store exactly once. Guarded by isHydrated so a re-render can never
//       // re-run it and wipe already-hydrated state with empty maps.
//       const layoutToLoad = initialData?.layout || {};
//       const themeToLoad = initialData?.theme || null;
//       const navigationToLoad = initialData?.navigation || null;

//       setInitialState(layoutToLoad, themeToLoad, navigationToLoad);
//       setIsHydrated(true);
//     }
//   }, [initialData, setInitialState, isHydrated]);

//   // When the seller switches pages, load that page's OWN saved draft layout
//   // from the DB (each page now persists under its own route). This keeps the
//   // canvas in sync with what the storefront resolves for that route, so
//   // per-page edits are shown and saved independently.
//   const firstPageLoadRef = useRef(true);
//   useEffect(() => {
//     if (!isHydrated) return;
//     if (firstPageLoadRef.current) {
//       firstPageLoadRef.current = false;
//       return;
//     }
//     const page = getPageById(activePage);
//     let cancelled = false;
//     // Persist any unsaved edits from the page we're leaving to ITS route before
//     // the store is reset with the next page's content.
//     flushIfPending();
//     getStoreDesignAction(storeId, page.path)
//       .then((data) => {
//         if (cancelled) return;
//         // Always hydrate the target page. Passing an empty/null layout resets
//         // all page-scoped slices (content, sectionProps, text styles, buttons,
//         // element geometry) so a page with no saved customization starts clean
//         // instead of inheriting the previous page's content.
//         setInitialState(data?.layout || null, data?.theme, data?.navigation);
//       })
//       .catch((error) => {
//         console.error("Failed to load page layout:", error);
//       });
//     return () => {
//       cancelled = true;
//     };
//   }, [activePage, isHydrated, storeId, setInitialState]);

//   const handleZoomOut = () => {
//     if (zoom === "fit") {
//       const nearest =
//         [...zoomPresets].reverse().find((p) => p < calculatedZoom) || 25;
//       setZoom(nearest);
//     } else {
//       const currentIndex = zoomPresets.indexOf(zoom);
//       if (currentIndex > 0) setZoom(zoomPresets[currentIndex - 1]);
//     }
//   };

//   const handleZoomIn = () => {
//     if (zoom === "fit") {
//       const nearest = zoomPresets.find((p) => p > calculatedZoom) || 150;
//       setZoom(nearest);
//     } else {
//       const currentIndex = zoomPresets.indexOf(zoom);
//       if (currentIndex < zoomPresets.length - 1)
//         setZoom(zoomPresets[currentIndex + 1]);
//     }
//   };

//   const CurrentTheme =
//     BuilderRegistry[activeTemplate as keyof typeof BuilderRegistry] ||
//     BuilderRegistry["default-template"];
//   const ActiveLayout = CurrentTheme?.BuilderLayout;
//   const ActivePageContent =
//     CurrentTheme?.pages?.[activePage as keyof typeof CurrentTheme.pages];

//   return (
//     <div className="flex flex-col h-full bg-[var(--color-bg-primary)] font-sans overflow-hidden text-[var(--color-text-primary)]">
//       {/* ── TOP BAR ── */}
//       <div className="flex-none h-14 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] flex items-center justify-between px-3 sm:px-4 z-30">
//         <div className="flex items-center gap-2 sm:gap-3 w-1/3">
//           <Link
//             href="/dashboard/store-settings/store-appearance/templates"
//             className="rounded-md hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] transition-colors"
//           >
//             <ChevronLeftIcon className="w-[18px] h-[18px]" />
//           </Link>
//           <div className="flex flex-col">
//             <h1 className="text-xs font-bold text-[var(--color-text-primary)] truncate max-w-[100px] sm:max-w-xs">
//               {templateName || "Modern Marketplace"}
//             </h1>
//             <AutosaveIndicator
//               status={autosaveStatus}
//               lastSavedAt={lastSavedAt}
//             />
//           </div>
//         </div>

//         <div className="flex items-center gap-2">
//           <div className="flex items-center bg-[var(--color-bg-secondary)] rounded-lg p-1 border border-[var(--color-border-default)]">
//             <button
//               onClick={() => {
//                 setDevice("desktop");
//                 setZoom("fit");
//               }}
//               className={`p-1.5 rounded-md transition-all ${device === "desktop" ? "bg-[var(--color-bg-primary)] text-[var(--color-brand-primary)] shadow-sm" : "text-[var(--color-text-muted)]"}`}
//             >
//               <MonitorIcon className="w-3.5 h-3.5" />
//             </button>
//             <button
//               onClick={() => {
//                 setDevice("mobile");
//                 setZoom("fit");
//               }}
//               className={`p-1.5 rounded-md transition-all ${device === "mobile" ? "bg-[var(--color-bg-primary)] text-[var(--color-brand-primary)] shadow-sm" : "text-[var(--color-text-muted)]"}`}
//             >
//               <SmartphoneIcon className="w-3.5 h-3.5" />
//             </button>
//           </div>
//         </div>

//         <div className="flex items-center justify-end gap-1.5 sm:gap-2 w-1/3">
//           <button
//             onClick={() => undo()}
//             disabled={!mounted || pastStates.length === 0}
//             className={`p-2 rounded-md transition-colors ${pastStates.length > 0 ? "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]" : "text-[var(--color-text-muted)] cursor-not-allowed"}`}
//           >
//             <UndoIcon className="w-4 h-4" />
//           </button>
//           <button
//             onClick={() => redo()}
//             disabled={!mounted || futureStates.length === 0}
//             className={`p-2 rounded-md transition-colors ${futureStates.length > 0 ? "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]" : "text-[var(--color-text-muted)] cursor-not-allowed"}`}
//           >
//             <RedoIcon className="w-4 h-4" />
//           </button>
//           <div className="w-px h-5 bg-[var(--color-border-default)] hidden sm:block" />
//           {storeSlug && (
//             <Link
//               href={`/${storeSlug}${getPageById(activePage).path === "/" ? "" : getPageById(activePage).path}?preview=1`}
//               target="_blank"
//               rel="noopener noreferrer"
//               className="p-2 sm:px-3 sm:py-1.5 rounded-md text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors flex items-center gap-1.5"
//             >
//               <PlayIcon className="w-3.5 h-3.5" />
//               <span className="hidden lg:inline text-xs font-bold">
//                 Preview
//               </span>
//             </Link>
//           )}
//           <PublishButton
//             storeId={storeId}
//             templateId={templateId}
//             activePage={activePage}
//             onBeforePublish={flushAutosave}
//           />
//         </div>
//       </div>

//       {/* ── WORKSPACE ── */}
//       <div
//         className="flex-1 relative overflow-hidden bg-[var(--color-bg-secondary)]"
//         ref={workspaceRef}
//         style={{
//           backgroundImage:
//             "radial-gradient(circle, #00000008 1px, transparent 1px)",
//           backgroundSize: "16px 16px",
//         }}
//       >
//         {/* Clicking the scrollable background clears the current selection */}
//         <div
//           className="absolute inset-0 overflow-auto"
//           onClick={() => {
//             setSelectedBlockId(null);
//             setIsEditingText(false);
//           }}
//         >
//           <div className="min-h-full min-w-full w-max flex p-10 sm:p-16">
//             <div
//               className="m-auto shrink-0 transition-all duration-300 ease-out relative"
//               style={{
//                 width: `${baseWidth * (calculatedZoom / 100)}px`,
//                 height: `${contentHeight * (calculatedZoom / 100)}px`,
//               }}
//             >
//               <div
//                 id="builder-canvas"
//                 ref={canvasRef}
//                 className={`
//                   @container
//                   absolute top-0 left-0 origin-top-left bg-white
//                   shadow-[0_4px_30px_rgba(0,0,0,0.1)]
//                   transition-all duration-300 ease-out flex flex-col overflow-hidden border-[4px] border-[var(--color-border-strong)]
//                   ${device === "mobile" ? "rounded-[2rem] shadow-2xl" : "rounded-[2rem]"}
//                 `}
//                   style={
//                     {
//                       width: `${baseWidth}px`,
//                       minHeight: "600px",
//                       height: "max-content",
//                       transform: `scale(${calculatedZoom / 100})`,

//                     // Backgrounds & Surfaces (from the seller's Brand settings)
//                     "--color-bg-surface": globalBrand.backgroundColor,
//                     "--color-bg-primary": globalBrand.backgroundColor,
//                     "--color-bg-secondary": isLightHex(
//                       globalBrand.backgroundColor,
//                     )
//                       ? "#f1f5f9"
//                       : "#1e293b",

//                     // Base Typography Colors
//                     "--color-text-primary": globalBrand.textColor,
//                     "--color-text-secondary": isLightHex(globalBrand.textColor)
//                       ? "#4b5563"
//                       : "#cbd5e1",

//                     // Dynamic Global Brand Variables
//                     "--color-brand-primary": globalBrand.primaryColor,
//                     "--color-brand-secondary": globalBrand.secondaryColor,
//                     "--font-heading": globalBrand.headingFont,
//                     "--font-body": globalBrand.bodyFont,
//                   } as React.CSSProperties
//                 }
//               >
//                 {/* Content stretches naturally; no fixed height or overflow */}
//                 <div className="w-full min-h-full flex flex-col overflow-x-hidden bg-[var(--color-bg-primary)]">
//                   <SnapLinesOverlay />
//                   {ActiveLayout ? (
//                     <ActiveLayout>
//                       {ActivePageContent ? (
//                         <ActivePageContent />
//                       ) : (
//                         <div className="flex items-center justify-center h-full min-h-[500px]">
//                           <h2 className="text-xl font-bold text-[var(--color-text-muted)]">
//                             Page "{activePage}" not found
//                           </h2>
//                         </div>
//                       )}
//                     </ActiveLayout>
//                   ) : (
//                     <div className="flex items-center justify-center h-full min-h-[500px]">
//                       <h2 className="text-xl font-bold text-[var(--color-danger)]">
//                         Theme "{activeTemplate}" not found
//                       </h2>
//                     </div>
//                   )}
//                 </div>
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* ── ZOOM CONTROLS (Canva Standard) ── */}
//         <div className="absolute bottom-6 right-6 z-30 flex items-center bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-lg shadow-lg p-1 text-sm select-none">
//           <button
//             onClick={handleZoomOut}
//             className="p-1.5 rounded hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]"
//           >
//             <MinusIcon className="w-[15px] h-[15px]" />
//           </button>
//           <div className="relative">
//             <button
//               onClick={() => setIsZoomMenuOpen(!isZoomMenuOpen)}
//               className="px-3 py-1.5 rounded hover:bg-[var(--color-bg-secondary)] flex items-center gap-1 min-w-[70px] justify-center font-medium text-[var(--color-text-primary)]"
//             >
//               <span>{zoom === "fit" ? "Fit" : `${zoom}%`}</span>
//               <ChevronDownIcon className="opacity-50 w-3.5 h-3.5" />
//             </button>
//             <AnimatePresence>
//               {isZoomMenuOpen && (
//                 <>
//                   <div
//                     className="fixed inset-0 z-10"
//                     onClick={() => setIsZoomMenuOpen(false)}
//                   />
//                   <motion.div
//                     initial={{ opacity: 0, y: 10, scale: 0.95 }}
//                     animate={{ opacity: 1, y: 0, scale: 1 }}
//                     exit={{ opacity: 0, y: 10, scale: 0.95 }}
//                     transition={{ duration: 0.15 }}
//                     className="absolute bottom-full right-0 mb-2 bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-xl py-1.5 min-w-[120px] z-20"
//                   >
//                     {zoomPresets.map((preset) => (
//                       <button
//                         key={preset}
//                         onClick={() => {
//                           setZoom(preset);
//                           setIsZoomMenuOpen(false);
//                         }}
//                         className={`w-full text-left px-4 py-2 hover:bg-[var(--color-bg-secondary)] text-[13px] ${zoom === preset ? "text-[var(--color-brand-primary)] font-semibold" : "text-[var(--color-text-secondary)]"}`}
//                       >
//                         {preset}%
//                       </button>
//                     ))}
//                     <div className="border-t border-[var(--color-border-default)] my-1" />
//                     <button
//                       onClick={() => {
//                         setZoom("fit");
//                         setIsZoomMenuOpen(false);
//                       }}
//                       className={`w-full text-left px-4 py-2 hover:bg-[var(--color-bg-secondary)] text-[13px] ${zoom === "fit" ? "text-[var(--color-brand-primary)] font-semibold" : "text-[var(--color-text-secondary)]"}`}
//                     >
//                       Fit to Screen
//                     </button>
//                   </motion.div>
//                 </>
//               )}
//             </AnimatePresence>
//           </div>
//           <button
//             onClick={handleZoomIn}
//             className="p-1.5 rounded hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]"
//           >
//             <PlusIcon className="w-[15px] h-[15px]" />
//           </button>
//         </div>

//         <TextEditToolbar />
//         <SectionSidebar />
//         <EditorPanel
//           activeTab={activeTab}
//           onClose={() => setActiveTab(null)}
//           activePage={activePage}
//           setActivePage={setActivePage}
//         />
//       </div>

//       {/* ── BOTTOM NAV ── */}
//       <nav className="flex-none h-16 bg-[var(--color-bg-surface)] border-t border-[var(--color-border-default)] flex items-center justify-center gap-6 z-40 relative shadow-[0_-4px_20px_rgba(0,0,0,0.02)]">
//         <BottomMenuButton
//           icon={<LayoutTemplateIcon className="w-5 h-5" strokeWidth={1.75} />}
//           label="Templates"
//           isActive={activeTab === "templates"}
//           onClick={() => setActiveTab("templates")}
//         />
//         <BottomMenuButton
//           icon={<FilesIcon className="w-5 h-5" strokeWidth={1.75} />}
//           label="Pages"
//           isActive={activeTab === "pages"}
//           onClick={() => setActiveTab("pages")}
//         />
//         <BottomMenuButton
//           icon={<PaletteIcon className="w-5 h-5" strokeWidth={1.75} />}
//           label="Brand"
//           isActive={activeTab === "brand"}
//           onClick={() => setActiveTab("brand")}
//         />
//       </nav>
//     </div>
//   );
// }

// /* =======================
//    AUTOSAVE STATUS INDICATOR
//    Replaces the misleading hardcoded "Unsaved changes" label with the real
//    draft-save state driven by useAutosave.
// ======================= */
// function AutosaveIndicator({
//   status,
//   lastSavedAt,
// }: {
//   status: AutosaveStatus;
//   lastSavedAt: number | null;
// }) {
//   const copy: Record<AutosaveStatus, string> = {
//     idle: "Draft",
//     saving: "Saving…",
//     saved: "Draft saved",
//     unsaved: "Unsaved changes",
//     error: "Save failed",
//   };

//   const dotColor: Record<AutosaveStatus, string> = {
//     idle: "var(--color-text-muted)",
//     saving: "var(--color-brand-primary)",
//     saved: "#22c55e",
//     unsaved: "var(--color-brand-primary)",
//     error: "var(--color-danger)",
//   };

//   const pulse = status === "saving" || status === "unsaved";

//   const relativeTime =
//     status === "saved" && lastSavedAt
//       ? ` · ${Math.max(0, Math.round((Date.now() - lastSavedAt) / 1000))}s ago`
//       : "";

//   return (
//     <span
//       className="flex items-center gap-1 text-[.6rem] md:text-xs text-[var(--color-text-muted)]"
//       title={
//         status === "saved" && lastSavedAt
//           ? new Date(lastSavedAt).toLocaleString()
//           : copy[status]
//       }
//     >
//       <span
//         className={`w-1.5 h-1.5 rounded-full inline-block ${pulse ? "animate-pulse" : ""}`}
//         style={{ backgroundColor: dotColor[status] }}
//       />
//       {copy[status]}
//       {relativeTime}
//     </span>
//   );
// }

"use client";

import { useStore } from "zustand";
import React, { useState, useEffect, useRef } from "react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  FilesIcon,
  LayoutTemplateIcon,
  MinusIcon,
  MonitorIcon,
  PaletteIcon,
  PlayIcon,
  PlusIcon,
  RedoIcon,
  SmartphoneIcon,
  UndoIcon,
} from "@/src/components/icons";
import { BuilderRegistry } from "@/src/templates/registry";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import BottomMenuButton from "./BottomMenuButton";
import { EditorPanel } from "./BottomMenuButtonModal";

import TextEditToolbar from "./TextEditToolbar";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import SnapLinesOverlay from "./utils/SnapLinesOverlay";
import SectionSidebar from "./utils/SectionSidebar";

// 1. Import the PublishButton we made! (Adjust the path if yours is saved elsewhere)
import PublishButton from "./PublishButton";
import { useAutosave, type AutosaveStatus } from "./useAutosave";
import { getStoreDesignAction } from "@/src/actions/template.actions";
import { getPageById } from "./pageRegistry";

// Derive a sensible secondary tone from a chosen hex color (darkens light
// surfaces, lightens dark surfaces) so the canvas bg/text hierarchy stays
// readable regardless of the seller's pick.
function isLightHex(hex: string): boolean {
  const m = hex.replace("#", "");
  if (m.length !== 6) return true;
  const r = parseInt(m.slice(0, 2), 16);
  const g = parseInt(m.slice(2, 4), 16);
  const b = parseInt(m.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 145;
}

type TabType = "templates" | "pages" | "brand" | null;

interface TemplatebuilderProps {
  storeId: string;
  templateId?: string;
  templateName?: string;
  storeSlug?: string;
  storeInfo?: {
    storeName?: string;
    description?: string;
    contactEmail?: string;
    phone?: string;
    address?: string;
    logo?: string;
  };
  initialData: {
    theme: any;
    layout: any;
    navigation?: any;
  };
}

export default function Templatebuilder({
  storeId,
  templateId,
  templateName,
  storeSlug,
  storeInfo,
  initialData,
}: TemplatebuilderProps) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [mounted, setMounted] = useState(false);
  const setInitialState = useBuilderStore((state) => state.setInitialState);
  const setStoreInfo = useBuilderStore((state) => state.setStoreInfo);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [activeTab, setActiveTab] = useState<TabType>("pages");
  const setActiveBreakpoint = useBuilderStore(
    (state) => state.setActiveBreakpoint,
  );

  // Make the seller's saved store details available to canvases (footer etc.).
  useEffect(() => {
    if (storeInfo) setStoreInfo(storeInfo);
  }, [storeInfo, setStoreInfo]);

  useEffect(() => {
    setActiveBreakpoint(device);
  }, [device, setActiveBreakpoint]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [activeTemplate, setActiveTemplate] = useState<string>(
    templateId || "default-template",
  );
  const [activePage, setActivePage] = useState<string>("home");

  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );

  const { undo, redo, pastStates, futureStates } = useStore(
    useBuilderStore.temporal,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const globalBrand = useBuilderStore((state) => state.globalBrand);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [calculatedZoom, setCalculatedZoom] = useState<number>(100);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);

  // Draft autosave: any persisted change is debounced and saved to the
  // draft columns. PublishButton flushes this before promoting to live.
  const {
    status: autosaveStatus,
    lastSavedAt,
    flush: flushAutosave,
    flushIfPending,
  } = useAutosave({
    storeId,
    templateId: activeTemplate,
    activePage,
    enabled: isHydrated,
  });

  const baseWidth = device === "desktop" ? 1200 : 375;
  const baseHeight = device === "desktop" ? 2000 : 812;
  const zoomPresets = [25, 50, 75, 100, 125, 150];

  // State and ref for dynamic canvas height
  const [contentHeight, setContentHeight] = useState(baseHeight);
  const canvasRef = useRef<HTMLDivElement>(null);

  // Reset height baseline when switching devices
  useEffect(() => {
    setContentHeight(baseHeight);
  }, [baseHeight]);

  // ResizeObserver lets the content dictate the height, with a 600px fallback
  useEffect(() => {
    if (!canvasRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        // Use 600px as a sensible minimum so empty canvases don't vanish
        setContentHeight(Math.max(600, entry.target.scrollHeight));
      }
    });
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, []); // Removed baseHeight dependency

  useEffect(() => {
    const handleResize = () => {
      if (!workspaceRef.current) return;
      const { clientWidth, clientHeight } = workspaceRef.current;
      const padding = 80;
      const availWidth = Math.max(clientWidth - padding, 200);

      if (zoom === "fit") {
        const zoomW = (availWidth / baseWidth) * 100;
        setCalculatedZoom(Math.min(Math.floor(zoomW), 100));
      } else {
        setCalculatedZoom(zoom);
      }
    };

    handleResize();
    const observer = new ResizeObserver(() => handleResize());
    if (workspaceRef.current) observer.observe(workspaceRef.current);

    return () => observer.disconnect();
  }, [zoom, device, baseWidth, baseHeight]);

  useEffect(() => {
    if (!isHydrated) {
      // Fallback to empty objects if initialData is null/undefined from the
      // database. This is the SINGLE hydration entry point: it deeply merges
      // the saved page layout (content, positions, sizes, elementBounds) into
      // the store exactly once. Guarded by isHydrated so a re-render can never
      // re-run it and wipe already-hydrated state with empty maps.
      const layoutToLoad = initialData?.layout || {};
      const themeToLoad = initialData?.theme || null;
      const navigationToLoad = initialData?.navigation || null;

      setInitialState(layoutToLoad, themeToLoad, navigationToLoad);
      setIsHydrated(true);
    }
  }, [initialData, setInitialState, isHydrated]);

  // When the seller switches pages, load that page's OWN saved draft layout
  // from the DB (each page now persists under its own route). This keeps the
  // canvas in sync with what the storefront resolves for that route, so
  // per-page edits are shown and saved independently.
  const firstPageLoadRef = useRef(true);
  useEffect(() => {
    if (!isHydrated) return;
    if (firstPageLoadRef.current) {
      firstPageLoadRef.current = false;
      return;
    }
    const page = getPageById(activePage);
    let cancelled = false;
    // Persist any unsaved edits from the page we're leaving to ITS route before
    // the store is reset with the next page's content.
    flushIfPending();
    getStoreDesignAction(storeId, page.path)
      .then((data) => {
        if (cancelled) return;
        // Always hydrate the target page. Passing an empty/null layout resets
        // all page-scoped slices (content, sectionProps, text styles, buttons,
        // element geometry) so a page with no saved customization starts clean
        // instead of inheriting the previous page's content.
        setInitialState(data?.layout || null, data?.theme, data?.navigation);
      })
      .catch((error) => {
        console.error("Failed to load page layout:", error);
      });
    return () => {
      cancelled = true;
    };
  }, [activePage, isHydrated, storeId, setInitialState]);

  const handleZoomOut = () => {
    if (zoom === "fit") {
      const nearest =
        [...zoomPresets].reverse().find((p) => p < calculatedZoom) || 25;
      setZoom(nearest);
    } else {
      const currentIndex = zoomPresets.indexOf(zoom);
      if (currentIndex > 0) setZoom(zoomPresets[currentIndex - 1]);
    }
  };

  const handleZoomIn = () => {
    if (zoom === "fit") {
      const nearest = zoomPresets.find((p) => p > calculatedZoom) || 150;
      setZoom(nearest);
    } else {
      const currentIndex = zoomPresets.indexOf(zoom);
      if (currentIndex < zoomPresets.length - 1)
        setZoom(zoomPresets[currentIndex + 1]);
    }
  };

  const CurrentTheme =
    BuilderRegistry[activeTemplate as keyof typeof BuilderRegistry] ||
    BuilderRegistry["default-template"];
  const ActiveLayout = CurrentTheme?.BuilderLayout;
  const ActivePageContent =
    CurrentTheme?.pages?.[activePage as keyof typeof CurrentTheme.pages];

  return (
    <div className="flex flex-col h-full bg-[var(--color-bg-primary)] font-sans overflow-hidden text-[var(--color-text-primary)]">
      {/* ── TOP BAR ── */}
      <div className="flex-none h-14 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] flex items-center justify-between px-3 sm:px-4 z-30">
        <div className="flex items-center gap-2 sm:gap-3 w-1/3">
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            className="rounded-md hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] transition-colors"
          >
            <ChevronLeftIcon className="w-[18px] h-[18px]" />
          </Link>
          <div className="flex flex-col">
            <h1 className="text-xs font-bold text-[var(--color-text-primary)] truncate max-w-[100px] sm:max-w-xs">
              {templateName || "Modern Marketplace"}
            </h1>
            <AutosaveIndicator
              status={autosaveStatus}
              lastSavedAt={lastSavedAt}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[var(--color-bg-secondary)] rounded-lg p-1 border border-[var(--color-border-default)]">
            <button
              onClick={() => {
                setDevice("desktop");
                setZoom("fit");
              }}
              className={`p-1.5 rounded-md transition-all ${device === "desktop" ? "bg-[var(--color-bg-primary)] text-[var(--color-brand-primary)] shadow-sm" : "text-[var(--color-text-muted)]"}`}
            >
              <MonitorIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setDevice("mobile");
                setZoom("fit");
              }}
              className={`p-1.5 rounded-md transition-all ${device === "mobile" ? "bg-[var(--color-bg-primary)] text-[var(--color-brand-primary)] shadow-sm" : "text-[var(--color-text-muted)]"}`}
            >
              <SmartphoneIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 sm:gap-2 w-1/3">
          <button
            onClick={() => undo()}
            disabled={!mounted || pastStates.length === 0}
            className={`p-2 rounded-md transition-colors ${pastStates.length > 0 ? "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]" : "text-[var(--color-text-muted)] cursor-not-allowed"}`}
          >
            <UndoIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => redo()}
            disabled={!mounted || futureStates.length === 0}
            className={`p-2 rounded-md transition-colors ${futureStates.length > 0 ? "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]" : "text-[var(--color-text-muted)] cursor-not-allowed"}`}
          >
            <RedoIcon className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-[var(--color-border-default)] hidden sm:block" />
          {storeSlug && (
            <Link
              href={`/${storeSlug}${getPageById(activePage).path === "/" ? "" : getPageById(activePage).path}?preview=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 sm:px-3 sm:py-1.5 rounded-md text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors flex items-center gap-1.5"
            >
              <PlayIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline text-xs font-bold">
                Preview
              </span>
            </Link>
          )}
          <PublishButton
            storeId={storeId}
            templateId={templateId}
            activePage={activePage}
            onBeforePublish={flushAutosave}
          />
        </div>
      </div>

      {/* ── WORKSPACE ── */}
      <div
        className="flex-1 relative overflow-hidden bg-[var(--color-bg-secondary)]"
        ref={workspaceRef}
        style={{
          backgroundImage:
            "radial-gradient(circle, #00000008 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      >
        {/* Clicking the scrollable background clears the current selection */}
        <div
          className="absolute inset-0 overflow-auto"
          onClick={() => {
            setSelectedBlockId(null);
            setIsEditingText(false);
          }}
        >
          <div className="min-h-full min-w-full w-max flex p-10 sm:p-16">
            <div
              className="m-auto shrink-0 transition-all duration-300 ease-out relative"
              style={{
                width: `${baseWidth * (calculatedZoom / 100)}px`,
                height: `${contentHeight * (calculatedZoom / 100)}px`,
              }}
            >
              <div
                id="builder-canvas"
                ref={canvasRef}
                className={`
                  @container
                  absolute top-0 left-0 origin-top-left bg-white
                  shadow-[0_4px_30px_rgba(0,0,0,0.1)]
                  transition-all duration-300 ease-out flex flex-col overflow-hidden border-[4px] border-[var(--color-border-strong)]
                  ${device === "mobile" ? "rounded-[2rem] shadow-2xl" : "rounded-[2rem]"}
                `}
                style={
                  {
                    width: `${baseWidth}px`,
                    minHeight: "600px",
                    height: "max-content",
                    transform: `scale(${calculatedZoom / 100})`,

                    // Backgrounds & Surfaces (from the seller's Brand settings)
                    "--color-bg-surface": globalBrand.backgroundColor,
                    "--color-bg-primary": globalBrand.backgroundColor,
                    "--color-bg-secondary": isLightHex(
                      globalBrand.backgroundColor,
                    )
                      ? "#f1f5f9"
                      : "#1e293b",

                    // Base Typography Colors
                    "--color-text-primary": globalBrand.textColor,
                    "--color-text-secondary": isLightHex(globalBrand.textColor)
                      ? "#4b5563"
                      : "#cbd5e1",

                    // Dynamic Global Brand Variables
                    "--color-brand-primary": globalBrand.primaryColor,
                    "--color-brand-secondary": globalBrand.secondaryColor,
                    "--font-heading": globalBrand.headingFont,
                    "--font-body": globalBrand.bodyFont,
                  } as React.CSSProperties
                }
              >
                {/* Content stretches naturally; no fixed height or overflow */}
                <div className="w-full min-h-full flex flex-col overflow-x-hidden bg-[var(--color-bg-primary)]">
                  <SnapLinesOverlay />
                  {ActiveLayout ? (
                    <ActiveLayout>
                      {ActivePageContent ? (
                        <ActivePageContent />
                      ) : (
                        <div className="flex items-center justify-center h-full min-h-[500px]">
                          <h2 className="text-xl font-bold text-[var(--color-text-muted)]">
                            Page "{activePage}" not found
                          </h2>
                        </div>
                      )}
                    </ActiveLayout>
                  ) : (
                    <div className="flex items-center justify-center h-full min-h-[500px]">
                      <h2 className="text-xl font-bold text-[var(--color-danger)]">
                        Theme "{activeTemplate}" not found
                      </h2>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── ZOOM CONTROLS (Canva Standard) ── */}
        <div className="absolute bottom-6 right-6 z-30 flex items-center bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-lg shadow-lg p-1 text-sm select-none">
          <button
            onClick={handleZoomOut}
            className="p-1.5 rounded hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]"
          >
            <MinusIcon className="w-[15px] h-[15px]" />
          </button>
          <div className="relative">
            <button
              onClick={() => setIsZoomMenuOpen(!isZoomMenuOpen)}
              className="px-3 py-1.5 rounded hover:bg-[var(--color-bg-secondary)] flex items-center gap-1 min-w-[70px] justify-center font-medium text-[var(--color-text-primary)]"
            >
              <span>{zoom === "fit" ? "Fit" : `${zoom}%`}</span>
              <ChevronDownIcon className="opacity-50 w-3.5 h-3.5" />
            </button>
            <AnimatePresence>
              {isZoomMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setIsZoomMenuOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute bottom-full right-0 mb-2 bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-xl py-1.5 min-w-[120px] z-20"
                  >
                    {zoomPresets.map((preset) => (
                      <button
                        key={preset}
                        onClick={() => {
                          setZoom(preset);
                          setIsZoomMenuOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2 hover:bg-[var(--color-bg-secondary)] text-[13px] ${zoom === preset ? "text-[var(--color-brand-primary)] font-semibold" : "text-[var(--color-text-secondary)]"}`}
                      >
                        {preset}%
                      </button>
                    ))}
                    <div className="border-t border-[var(--color-border-default)] my-1" />
                    <button
                      onClick={() => {
                        setZoom("fit");
                        setIsZoomMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2 hover:bg-[var(--color-bg-secondary)] text-[13px] ${zoom === "fit" ? "text-[var(--color-brand-primary)] font-semibold" : "text-[var(--color-text-secondary)]"}`}
                    >
                      Fit to Screen
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
          <button
            onClick={handleZoomIn}
            className="p-1.5 rounded hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]"
          >
            <PlusIcon className="w-[15px] h-[15px]" />
          </button>
        </div>

        <TextEditToolbar />
        <SectionSidebar />
        <EditorPanel
          activeTab={activeTab}
          onClose={() => setActiveTab(null)}
          activePage={activePage}
          setActivePage={setActivePage}
        />
      </div>

      {/* ── BOTTOM NAV ── */}
      <nav className="flex-none h-16 bg-[var(--color-bg-surface)] border-t border-[var(--color-border-default)] flex items-center justify-center gap-6 z-40 relative shadow-[0_-4px_20px_rgba(0,0,0,0.02)]">
        <BottomMenuButton
          icon={<LayoutTemplateIcon className="w-5 h-5" strokeWidth={1.75} />}
          label="Templates"
          isActive={activeTab === "templates"}
          onClick={() => setActiveTab("templates")}
        />
        <BottomMenuButton
          icon={<FilesIcon className="w-5 h-5" strokeWidth={1.75} />}
          label="Pages"
          isActive={activeTab === "pages"}
          onClick={() => setActiveTab("pages")}
        />
        <BottomMenuButton
          icon={<PaletteIcon className="w-5 h-5" strokeWidth={1.75} />}
          label="Brand"
          isActive={activeTab === "brand"}
          onClick={() => setActiveTab("brand")}
        />
      </nav>
    </div>
  );
}

/* =======================
   AUTOSAVE STATUS INDICATOR
   Replaces the misleading hardcoded "Unsaved changes" label with the real
   draft-save state driven by useAutosave.
======================= */
function AutosaveIndicator({
  status,
  lastSavedAt,
}: {
  status: AutosaveStatus;
  lastSavedAt: number | null;
}) {
  const copy: Record<AutosaveStatus, string> = {
    idle: "Draft",
    saving: "Saving…",
    saved: "Draft saved",
    unsaved: "Unsaved changes",
    error: "Save failed",
  };

  const dotColor: Record<AutosaveStatus, string> = {
    idle: "var(--color-text-muted)",
    saving: "var(--color-brand-primary)",
    saved: "#22c55e",
    unsaved: "var(--color-brand-primary)",
    error: "var(--color-danger)",
  };

  const pulse = status === "saving" || status === "unsaved";

  const relativeTime =
    status === "saved" && lastSavedAt
      ? ` · ${Math.max(0, Math.round((Date.now() - lastSavedAt) / 1000))}s ago`
      : "";

  return (
    <span
      className="flex items-center gap-1 text-[.6rem] md:text-xs text-[var(--color-text-muted)]"
      title={
        status === "saved" && lastSavedAt
          ? new Date(lastSavedAt).toLocaleString()
          : copy[status]
      }
    >
      <span
        className={`w-1.5 h-1.5 rounded-full inline-block ${pulse ? "animate-pulse" : ""}`}
        style={{ backgroundColor: dotColor[status] }}
      />
      {copy[status]}
      {relativeTime}
    </span>
  );
}

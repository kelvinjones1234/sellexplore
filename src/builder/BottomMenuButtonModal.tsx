import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckIcon, ChevronDownIcon, FileTextIcon, LayoutTemplateIcon, LinkIcon, PlusIcon, Trash2Icon, XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import BrandSettings from "./utils/BrandSettings";
import VersionHistory from "./utils/VersionHistory";
import { PAGE_REGISTRY } from "./pageRegistry";
import { useBuilderStore, type NavItem } from "./store/useBuilderStore";
import { useToast } from "@/src/context/ToastContext";
import {
  DEFAULT_TEMPLATE_ID,
  getAllTemplateManifests,
  getTemplateManifest,
} from "@/src/templates/registry";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import { switchStoreTemplateDraftAction } from "@/src/actions/template.actions";

// --- TYPES ---
type TabType = "templates" | "pages" | "brand" | null;

interface EditorPanelProps {
  activeTab: TabType;
  onClose: () => void;
  activePage: string;
  setActivePage: React.Dispatch<React.SetStateAction<string>>;
  activeTemplate?: string;
  setActiveTemplate?: (templateId: string) => void;
  availableTemplateSlugs?: string[];
}

/* =======================
   SOLID, COMPACT SLIDE-UP WRAPPER
======================= */
export const EditorPanel = ({
  activeTab,
  onClose,
  activePage,
  setActivePage,
  activeTemplate,
  setActiveTemplate,
  availableTemplateSlugs,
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
          component: (
            <TemplatesSettings
              activeTemplate={activeTemplate}
              setActiveTemplate={setActiveTemplate}
              availableTemplateSlugs={availableTemplateSlugs}
            />
          ),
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
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {content.subtitle}
                  </span>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)]"
                >
                  <XIcon className="w-4 h-4" strokeWidth={2} />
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
  const { showToast } = useToast();
  const pages = PAGE_REGISTRY.map((page) => ({
    ...page,
    icon:
      page.id === "product-detail" ? (
        <LayoutTemplateIcon className="w-3.5 h-3.5" />
      ) : (
        <FileTextIcon className="w-3.5 h-3.5" />
      ),
  }));

  const handleSelectPage = (pageId: string) => {
    if (activePage === pageId) return;
    setActivePage(pageId);
    const page = pages.find((p) => p.id === pageId);
    showToast(
      "Page switched",
      page ? `Now editing "${page.name}"` : undefined,
      "info",
    );
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Pages grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {pages.map((page) => {
          const isActive = activePage === page.id;

          return (
            <div
              key={page.id}
              onClick={() => handleSelectPage(page.id)}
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
                {isActive && <CheckIcon className="text-[var(--color-brand-primary)] w-3.5 h-3.5" strokeWidth={3} />}
              </div>

              <div className="flex flex-col">
                <span className={`text-xs font-semibold ${isActive ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]"}`}>
                  {page.name}
                </span>
                <span className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {page.path}
                </span>
              </div>
            </div>
          );
        })}

        {/* Add New Page Button - Compact */}
        <button
          onClick={() =>
            showToast(
              "Custom pages are on the way",
              "For now, edit the built-in pages — Home, Categories, About and Product Detail.",
              "info",
            )
          }
          className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/5 transition-all min-h-[85px]"
        >
          <PlusIcon className="w-4 h-4" />
          <span className="text-xs font-semibold">New Page</span>
        </button>
      </div>

      <NavigationEditor />

      <VersionHistory />
    </div>
  );
};

/* =======================
   NAVIGATION EDITOR
======================= */
const NavigationEditor = () => {
  const { showToast } = useToast();
  const navigation = useBuilderStore((state) => state.navigation);
  const updateNavItem = useBuilderStore((state) => state.updateNavItem);
  const addNavItem = useBuilderStore((state) => state.addNavItem);
  const removeNavItem = useBuilderStore((state) => state.removeNavItem);
  const moveNavItem = useBuilderStore((state) => state.moveNavItem);

  const handleMove = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    if (to < 0 || to >= navigation.length) return;
    moveNavItem(index, to);
  };

  const handleAdd = () => {
    addNavItem();
    showToast("Link added", "Fill in the label and path, then it appears in the header.", "success");
  };

  const handleRemove = (index: number) => {
    const item = navigation[index];
    removeNavItem(index);
    showToast(
      "Link removed",
      item?.label ? `"${item.label}" was removed from the header.` : undefined,
      "info",
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="flex flex-col">
          <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Navigation Menu
          </h4>
          <span className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Shown in the header of every page. Links open on your storefront.
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {navigation.map((item: NavItem, index: number) => (
          <div
            key={item.id ?? index}
            className="flex items-center gap-2 p-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] transition-colors focus-within:border-[var(--color-brand-primary)]"
          >
            <div className="flex flex-col gap-0.5 shrink-0">
              <button
                onClick={() => handleMove(index, -1)}
                disabled={index === 0}
                className="p-1 rounded-md hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                title="Move up"
              >
                <ChevronDownIcon className="w-3 h-3 rotate-180" strokeWidth={2} />
              </button>
              <button
                onClick={() => handleMove(index, 1)}
                disabled={index === navigation.length - 1}
                className="p-1 rounded-md hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                title="Move down"
              >
                <ChevronDownIcon className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>

            <div className="flex flex-1 flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <FloatingLabelInput
                  id={`nav-label-${item.id ?? index}`}
                  name={`nav-label-${index}`}
                  type="text"
                  value={item.label}
                  onChange={(e) => updateNavItem(index, { label: e.target.value })}
                  placeholder="Label"
                />
              </div>
              <div className="flex-1">
                <FloatingLabelInput
                  id={`nav-href-${item.id ?? index}`}
                  name={`nav-href-${index}`}
                  type="text"
                  value={item.href}
                  onChange={(e) => updateNavItem(index, { href: e.target.value })}
                  placeholder="Path (e.g. /about)"
                  icon={<LinkIcon className="w-3.5 h-3.5" />}
                />
              </div>
            </div>

            <button
              onClick={() => handleRemove(index)}
              className="p-2 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 transition-colors shrink-0"
              title="Remove link"
            >
              <Trash2Icon className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={handleAdd}
        className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border-2 border-dashed border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/5 transition-all"
      >
        <PlusIcon className="w-3.5 h-3.5" />
        Add Link
      </button>
    </div>
  );
};

/* =======================
   TAB 2: TEMPLATES SETTINGS
======================= */
interface TemplatesSettingsProps {
  activeTemplate?: string;
  setActiveTemplate?: (templateId: string) => void;
  availableTemplateSlugs?: string[];
}

const TemplatesSettings = ({
  activeTemplate = DEFAULT_TEMPLATE_ID,
  setActiveTemplate,
  availableTemplateSlugs,
}: TemplatesSettingsProps) => {
  const { showToast } = useToast();
  const templates = getAllTemplateManifests().filter(
    (tpl) => !availableTemplateSlugs || availableTemplateSlugs.includes(tpl.id),
  );

  const handleSelect = async (templateId: string) => {
    if (templateId === activeTemplate) return;

    const targetTemplate = getTemplateManifest(templateId);
    const state = useBuilderStore.getState();

    const currentLayout = {
      content: state.content,
      mobileContent: state.mobileContent,
      textColor: state.textColor,
      fontFamily: state.fontFamily,
      fontSize: state.fontSize,
      textAlign: state.textAlign,
      textTransform: state.textTransform,
      textFormats: state.textFormats,
      lineHeight: state.lineHeight,
      letterSpacing: state.letterSpacing,
      buttonBackgrounds: state.buttonBackgrounds,
      buttonBorderColors: state.buttonBorderColors,
      buttonBorderWidths: state.buttonBorderWidths,
      buttonRadii: state.buttonRadii,
      buttonLinks: state.buttonLinks,
      iconProps: state.iconProps,
      sectionProps: state.sectionProps,
      pageSections: state.pageSections,
      positions: state.positions,
      sizes: state.sizes,
      elementBounds: state.elementBounds,
    };

    const { portedLayout, portedBrand } = portLayoutToTargetTheme({
      currentLayout,
      currentBrand: state.globalBrand,
      targetTemplate,
    });

    state.setActiveTemplateId(templateId);
    state.setInitialState(portedLayout, portedBrand, state.navigation);
    if (setActiveTemplate) setActiveTemplate(templateId);

    const switchResult = await switchStoreTemplateDraftAction(templateId);
    if (!switchResult.success) {
      showToast(
        "Switch incomplete",
        switchResult.message || "Switched locally, but failed to persist draft template.",
        "error",
      );
      return;
    }

    showToast(
      "Theme Applied",
      `Switched to "${targetTemplate.name}". Your content and custom colors have been preserved.`,
      "success",
    );
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
      {templates.map((tpl) => {
        const isActive = tpl.id === activeTemplate;
        return (
          <div
            key={tpl.id}
            onClick={() => handleSelect(tpl.id)}
            className="flex flex-col gap-2 cursor-pointer group"
          >
            <div
              className={`aspect-[4/3] rounded-lg border transition-all ${
                isActive
                  ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]"
                  : "border-[var(--color-border-default)] group-hover:border-[var(--color-border-strong)]"
              } bg-[var(--color-bg-surface)] relative overflow-hidden flex flex-col`}
            >
              {/* Wireframe / Thumbnail Preview */}
              {tpl.previewImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tpl.previewImage}
                  alt={tpl.name}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col gap-1.5 p-3 opacity-30 group-hover:opacity-50 transition-opacity">
                  <div className="w-full h-2 bg-[var(--color-border-strong)] rounded-sm" />
                  <div className="w-full h-10 bg-[var(--color-border-strong)] rounded-md mt-1" />
                  <div className="w-1/2 h-2 bg-[var(--color-border-strong)] rounded-sm mt-auto" />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-0.5">
              <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                {tpl.name}
              </span>
              {isActive && (
                <span className="text-[10px] font-bold text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10 px-1.5 py-0.5 rounded uppercase">
                  Active
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};




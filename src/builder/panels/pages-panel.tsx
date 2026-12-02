"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  LayoutTemplateIcon,
  LinkIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { PAGE_REGISTRY } from "@/src/builder/page-registry";
import type { OS2EditorPageState } from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore, type NavItem } from "@/src/builder/store/use-builder-store";
import { useToast } from "@/src/context/toast-context";
import VersionHistory from "@/src/builder/utils/version-history";
import NavbarHeightControl from "@/src/builder/utils/navbar-height-control";

interface PagesPanelProps {
  activePage: string;
  setActivePage: (pageId: string) => void;
  onAfterSelectPage?: () => void;
  customPages?: OS2EditorPageState[];
  onCreateCustomPage?: () => void;
  onToggleCustomPagePublished?: (pageKey: string, nextPublished: boolean) => void;
  onDeleteCustomPage?: (pageKey: string) => void;
  storeThemeId?: string | null;
  onOS2Rollback?: (versionId: string) => Promise<void>;
}

export default function PagesPanel({
  activePage,
  setActivePage,
  onAfterSelectPage,
  customPages = [],
  onCreateCustomPage,
  onToggleCustomPagePublished,
  onDeleteCustomPage,
  storeThemeId,
  onOS2Rollback,
}: PagesPanelProps) {
  const { showToast } = useToast();
  const navigation = useBuilderStore((state) => state.navigation);
  const updateNavItem = useBuilderStore((state) => state.updateNavItem);
  const addNavItem = useBuilderStore((state) => state.addNavItem);
  const removeNavItem = useBuilderStore((state) => state.removeNavItem);
  const moveNavItem = useBuilderStore((state) => state.moveNavItem);

  const handleSelectPage = (pageId: string) => {
    if (activePage === pageId) {
      onAfterSelectPage?.();
      return;
    }
    setActivePage(pageId);
    const stdPage = PAGE_REGISTRY.find((p) => p.id === pageId);
    const custom = customPages.find((p) => p.pageKey === pageId);
    const label = stdPage?.name ?? custom?.title;
    showToast(
      "Page switched",
      label ? `Now editing "${label}"` : undefined,
      "info",
    );
    onAfterSelectPage?.();
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    if (to < 0 || to >= navigation.length) return;
    moveNavItem(index, to);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Standard Storefront Pages List */}
      <div className="space-y-2">
        <p className="dash-overline">Storefront pages</p>
        <div className="space-y-1.5">
          {PAGE_REGISTRY.map((page) => {
            const isActive = activePage === page.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => handleSelectPage(page.id)}
                className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-[10px] border text-left transition-colors cursor-pointer ${
                  isActive
                    ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]"
                    : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 ${
                      isActive
                        ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)]"
                        : "bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    {page.id === "product-detail" ? (
                      <LayoutTemplateIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    ) : (
                      <FileTextIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                      {page.name}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--dash-ink-muted)] truncate">
                      {page.path}
                    </p>
                  </div>
                </div>
                {isActive && (
                  <CheckIcon
                    className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0"
                    strokeWidth={2.2}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Pages (OS 2.0) */}
      {(onCreateCustomPage || customPages.length > 0) && (
        <div className="pt-4 border-t border-[var(--dash-border)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="dash-overline">Custom pages</p>
            {onCreateCustomPage && (
              <button
                type="button"
                onClick={onCreateCustomPage}
                className="text-[11.5px] font-medium text-[var(--dash-brand)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <PlusIcon className="w-3 h-3" strokeWidth={2} />
                <span>New page</span>
              </button>
            )}
          </div>

          {customPages.length === 0 ? (
            <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
              Add standalone landing pages like Lookbooks, FAQ, or Sizing Guide.
            </p>
          ) : (
            <div className="space-y-1.5">
              {customPages.map((page) => {
                const isActive = activePage === page.pageKey;
                return (
                  <div
                    key={page.pageKey}
                    className={`flex items-center gap-1.5 p-2 rounded-[10px] border transition-colors ${
                      isActive
                        ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]"
                        : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPage(page.pageKey)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <div
                        className={`w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 ${
                          isActive
                            ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)]"
                            : "bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
                        }`}
                      >
                        <FileTextIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                          {page.title}
                        </p>
                        <p className="text-[10.5px] font-mono text-[var(--dash-ink-muted)] truncate">
                          {page.route}
                        </p>
                      </div>
                    </button>

                    {onToggleCustomPagePublished && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleCustomPagePublished(
                            page.pageKey,
                            !page.isPublished,
                          )
                        }
                        title={
                          page.isPublished
                            ? "Published (click to hide)"
                            : "Hidden draft (click to publish)"
                        }
                        aria-label={
                          page.isPublished
                            ? `Hide ${page.title}`
                            : `Publish ${page.title}`
                        }
                        className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)]"
                      >
                        {page.isPublished ? (
                          <EyeIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                        ) : (
                          <EyeOffIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                        )}
                      </button>
                    )}

                    {onDeleteCustomPage && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomPage(page.pageKey)}
                        title="Delete custom page"
                        aria-label={`Delete ${page.title}`}
                        className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)]"
                      >
                        <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Navigation Menu */}
      <div className="pt-4 border-t border-[var(--dash-border)] space-y-3">
        <div>
          <p className="dash-overline">Navigation menu</p>
          <p className="dash-caption mt-0.5">
            Shown in your storefront header &amp; footer.
          </p>
        </div>

        <div className="space-y-2">
          {navigation.map((item: NavItem, index: number) => (
            <div
              key={item.id ?? index}
              className="p-2.5 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/50 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
                  Link {index + 1}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleMove(index, -1)}
                    disabled={index === 0}
                    aria-label="Move link up"
                    className="w-8 h-8 lg:w-6 lg:h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] disabled:opacity-30"
                  >
                    <ChevronDownIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3 rotate-180" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(index, 1)}
                    disabled={index === navigation.length - 1}
                    aria-label="Move link down"
                    className="w-8 h-8 lg:w-6 lg:h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] disabled:opacity-30"
                  >
                    <ChevronDownIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeNavItem(index)}
                    aria-label={`Remove ${item.label || "link"}`}
                    className="w-8 h-8 lg:w-6 lg:h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)]"
                  >
                    <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                </div>
              </div>

              <FloatingLabelInput
                id={`nav-label-${item.id ?? index}`}
                name={`nav-label-${index}`}
                type="text"
                value={item.label}
                onChange={(e) => updateNavItem(index, { label: e.target.value })}
                placeholder="Label"
              />
              <FloatingLabelInput
                id={`nav-href-${item.id ?? index}`}
                name={`nav-href-${index}`}
                type="text"
                value={item.href}
                onChange={(e) => updateNavItem(index, { href: e.target.value })}
                placeholder="Path (e.g. /about)"
                icon={<LinkIcon className="w-3.5 h-3.5" strokeWidth={1.6} />}
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            addNavItem();
            showToast(
              "Link added",
              "Edit its label and path to update your header.",
              "success",
            );
          }}
          className="w-full h-10 lg:h-9 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/30 text-[12.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Add link</span>
        </button>

        <div className="pt-3 border-t border-[var(--dash-border)]">
          <NavbarHeightControl />
        </div>
      </div>

      {/* Version History */}
      <div className="pt-4 border-t border-[var(--dash-border)]">
        <VersionHistory
          storeThemeId={storeThemeId}
          onOS2Rollback={onOS2Rollback}
        />
      </div>
    </div>
  );
}

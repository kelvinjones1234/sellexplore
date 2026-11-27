"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConfirmationModal from "@/src/components/confirmation-modal";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  EditIcon,
  ExploreGridIcon,
  EyeIcon,
  EyeOffIcon,
  PackageIcon,
  PlusIcon,
  SparklesIcon,
  StoreIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type {
  AdminExploreCategoryDTO,
  AdminSpotlightData,
} from "@/src/lib/admin/explore-shared";
import { getProductUrl, getStoreUrl } from "@/src/lib/site";
import ExploreCategoryModal, {
  type ExploreCategoryModalTarget,
} from "./explore-category-modal";

interface ExploreCurationClientProps {
  initialTab: "categories" | "spotlight";
  initialCategories: AdminExploreCategoryDTO[];
  initialSpotlight: AdminSpotlightData;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function formatPrice(value: string): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₦0";
  return `₦${num.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

export default function ExploreCurationClient({
  initialTab,
  initialCategories,
  initialSpotlight,
}: ExploreCurationClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<"categories" | "spotlight">(
    initialTab,
  );
  const [categories, setCategories] =
    useState<AdminExploreCategoryDTO[]>(initialCategories);
  const [spotlight, setSpotlight] =
    useState<AdminSpotlightData>(initialSpotlight);

  const [categoryModalTarget, setCategoryModalTarget] =
    useState<ExploreCategoryModalTarget>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminExploreCategoryDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [pinProductId, setPinProductId] = useState("");
  const [pinStoreId, setPinStoreId] = useState("");
  const [productUntilDrafts, setProductUntilDrafts] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(
      initialSpotlight.products.map((p) => [
        p.id,
        toDateInputValue(p.featuredUntil),
      ]),
    ),
  );
  const [storeUntilDrafts, setStoreUntilDrafts] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(
      initialSpotlight.stores.map((s) => [
        s.id,
        toDateInputValue(s.featuredUntil),
      ]),
    ),
  );

  const switchTab = (nextTab: "categories" | "spotlight") => {
    setActiveTab(nextTab);
    router.replace(
      nextTab === "categories"
        ? "/admin/explore"
        : `/admin/explore?tab=${nextTab}`,
      { scroll: false },
    );
  };

  const refreshSpotlight = async () => {
    const res = await fetch("/api/admin/explore/spotlight", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const next = (await res.json()) as AdminSpotlightData;
    setSpotlight(next);
    setProductUntilDrafts(
      Object.fromEntries(
        next.products.map((p) => [p.id, toDateInputValue(p.featuredUntil)]),
      ),
    );
    setStoreUntilDrafts(
      Object.fromEntries(
        next.stores.map((s) => [s.id, toDateInputValue(s.featuredUntil)]),
      ),
    );
  };

  const handleToggleCategoryActive = async (cat: AdminExploreCategoryDTO) => {
    setBusyKey(`cat-${cat.id}`);
    try {
      const res = await fetch(`/api/admin/explore/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      const payload = (await res.json().catch(() => null)) as {
        category?: AdminExploreCategoryDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.category) {
        throw new Error(payload?.error || "Unable to update category.");
      }
      setCategories((prev) =>
        prev.map((item) => (item.id === cat.id ? payload.category! : item)),
      );
      showToast(
        payload.category.isActive ? "Category visible" : "Category hidden",
        `${cat.name} has been updated on Explore.`,
        "success",
      );
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update category.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updatedList = reordered.map((c, idx) => ({ ...c, sortOrder: idx }));
    const previous = categories;

    setCategories(updatedList);
    setBusyKey(`cat-reorder`);

    try {
      const res = await fetch("/api/admin/explore/categories/reorder", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderedIds: updatedList.map((c) => c.id) }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to reorder categories.");
      }
      showToast("Order saved", "Explore category order updated.", "success");
    } catch (err) {
      setCategories(previous);
      showToast(
        "Reorder failed",
        err instanceof Error ? err.message : "Unable to reorder categories.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(
        `/api/admin/explore/categories/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to delete category.");
      }
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      showToast(
        "Category deleted",
        `${deleteTarget.name} was removed from Explore.`,
        "success",
      );
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete category.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMoveSpotlight = async (
    entity: "product" | "store",
    index: number,
    direction: -1 | 1,
  ) => {
    const list = entity === "product" ? spotlight.products : spotlight.stores;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setBusyKey(`reorder-${entity}`);
    try {
      const res = await fetch("/api/admin/explore/spotlight", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          target: "reorder",
          entity,
          orderedIds: reordered.map((item) => item.id),
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to reorder Spotlight.");
      }
      await refreshSpotlight();
      showToast(
        "Spotlight order saved",
        `Updated ${entity} Spotlight placement order.`,
        "success",
      );
    } catch (err) {
      showToast(
        "Reorder failed",
        err instanceof Error ? err.message : "Unable to reorder Spotlight.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSpotlightMutation = async (
    target: "product" | "store",
    id: string,
    body: {
      isFeatured: boolean;
      featuredOrder?: number | null;
      featuredUntil?: string | null;
    },
    successTitle: string,
  ) => {
    setBusyKey(`${target}-${id}`);
    try {
      const res = await fetch("/api/admin/explore/spotlight", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target, id, ...body }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to update Spotlight.");
      }
      await refreshSpotlight();
      showToast(successTitle, "Explore Spotlight updated.", "success");
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update Spotlight.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          role="tablist"
          aria-label="Explore curation sections"
          className="inline-flex items-center p-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--dash-shadow-card)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "categories"}
            onClick={() => switchTab("categories")}
            className={`h-9 px-4 rounded-full text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
              activeTab === "categories"
                ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)] shadow-[var(--dash-shadow-brand)]"
                : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            Categories ({categories.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "spotlight"}
            onClick={() => switchTab("spotlight")}
            className={`h-9 px-4 rounded-full text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
              activeTab === "spotlight"
                ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)] shadow-[var(--dash-shadow-brand)]"
                : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            Spotlight Placements (
            {spotlight.products.length + spotlight.stores.length})
          </button>
        </div>

        {activeTab === "categories" && (
          <button
            type="button"
            onClick={() => setCategoryModalTarget({ mode: "create" })}
            className="dash-btn-primary inline-flex items-center gap-1.5 h-9 px-4 text-[13px]"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>New category</span>
          </button>
        )}
      </div>

      {/* Categories Tab */}
      {activeTab === "categories" && (
        <div className="dash-card overflow-hidden">
          {categories.length === 0 ? (
            <div className="p-8 sm:p-10 text-center">
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
                <ExploreGridIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <p className="dash-item-title">No Explore categories yet</p>
              <p className="dash-body-sm mt-1">
                Create curated categories to organize pills on the public
                Explore page.
              </p>
              <button
                type="button"
                onClick={() => setCategoryModalTarget({ mode: "create" })}
                className="dash-btn-primary mt-4 h-9 px-4 text-[13px]"
              >
                Create first category
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--dash-border)]">
              {categories.map((cat, idx) => {
                const isBusy =
                  busyKey === `cat-${cat.id}` || busyKey === "cat-reorder";

                return (
                  <div
                    key={cat.id}
                    className="p-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || isBusy}
                          onClick={() => void handleMoveCategory(idx, -1)}
                          aria-label={`Move ${cat.name} up`}
                          className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronDownIcon
                            className="w-4 h-4 rotate-180"
                            strokeWidth={1.75}
                          />
                        </button>
                        <button
                          type="button"
                          disabled={idx === categories.length - 1 || isBusy}
                          onClick={() => void handleMoveCategory(idx, 1)}
                          aria-label={`Move ${cat.name} down`}
                          className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronDownIcon
                            className="w-4 h-4"
                            strokeWidth={1.75}
                          />
                        </button>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                            #{idx + 1}
                          </span>
                          <p className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                            {cat.name}
                          </p>
                          <span className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)]">
                            /{cat.slug}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                              cat.isActive
                                ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                                : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]"
                            }`}
                          >
                            {cat.isActive ? "Active" : "Hidden"}
                          </span>
                        </div>
                        {cat.description && (
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5 truncate">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:shrink-0">
                      <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums mr-1">
                        {cat.productsCount} mapped
                      </span>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleCategoryActive(cat)}
                        className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 text-[12px] disabled:opacity-50"
                      >
                        {cat.isActive ? (
                          <>
                            <EyeOffIcon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.6}
                            />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <EyeIcon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.6}
                            />
                            <span>Show</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setCategoryModalTarget({
                            mode: "edit",
                            category: cat,
                          })
                        }
                        className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-3 text-[12px] disabled:opacity-50"
                      >
                        <EditIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(cat);
                        }}
                        aria-label={`Delete ${cat.name}`}
                        className="dash-btn-secondary inline-flex items-center justify-center w-8 h-8 p-0 text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                      >
                        <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Spotlight Placements Tab */}
      {activeTab === "spotlight" && (
        <div className="space-y-5">
          {/* Pinned Products */}
          <section className="dash-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="dash-section-title flex items-center gap-2">
                  <SparklesIcon
                    className="w-4 h-4 text-[var(--dash-brand)]"
                    strokeWidth={1.75}
                  />
                  <span>Spotlight Products ({spotlight.products.length})</span>
                </h2>
                <p className="dash-body-sm mt-0.5">
                  Pinned live products displayed in the Explore hero
                  constellation and Featured grid.
                </p>
              </div>

              {spotlight.eligibleProducts.length > 0 && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="w-full sm:w-64">
                    <FloatingLabelSelect
                      name="pinProductId"
                      value={pinProductId}
                      onChange={(val) => setPinProductId(String(val))}
                      placeholder="Select live product to pin"
                      options={[
                        { value: "", label: "Select live product..." },
                        ...spotlight.eligibleProducts.map((p) => ({
                          value: p.id,
                          label: `${p.label} — ${p.secondary}`,
                        })),
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!pinProductId || busyKey !== null}
                    onClick={() => {
                      const targetId = pinProductId;
                      setPinProductId("");
                      void handleSpotlightMutation(
                        "product",
                        targetId,
                        {
                          isFeatured: true,
                          featuredOrder: spotlight.products.length,
                        },
                        "Product pinned",
                      );
                    }}
                    className="dash-btn-primary h-10 px-4 text-[12.5px] shrink-0 disabled:opacity-50"
                  >
                    Pin
                  </button>
                </div>
              )}
            </div>

            {spotlight.products.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-center dash-body-sm">
                No products are currently pinned to Explore Spotlight.
              </div>
            ) : (
              <div className="divide-y divide-[var(--dash-border)] border border-[var(--dash-border)] rounded-[12px] overflow-hidden">
                {spotlight.products.map((product, idx) => {
                  const isBusy =
                    busyKey === `product-${product.id}` ||
                    busyKey === "reorder-product";
                  const draftUntil = productUntilDrafts[product.id] ?? "";

                  return (
                    <div
                      key={product.id}
                      className="p-3.5 bg-[var(--dash-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || isBusy}
                            onClick={() =>
                              void handleMoveSpotlight("product", idx, -1)
                            }
                            aria-label={`Move ${product.name} up`}
                            className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronDownIcon
                              className="w-4 h-4 rotate-180"
                              strokeWidth={1.75}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={
                              idx === spotlight.products.length - 1 || isBusy
                            }
                            onClick={() =>
                              void handleMoveSpotlight("product", idx, 1)
                            }
                            aria-label={`Move ${product.name} down`}
                            className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronDownIcon
                              className="w-4 h-4"
                              strokeWidth={1.75}
                            />
                          </button>
                        </div>

                        <div className="w-10 h-10 rounded-[8px] bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 shrink-0 overflow-hidden flex items-center justify-center">
                          {product.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.thumbnail}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <PackageIcon
                              className="w-4 h-4 text-[var(--dash-ink-muted)]"
                              strokeWidth={1.6}
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                              #{idx + 1}
                            </span>
                            <a
                              href={getProductUrl(
                                product.store.slug,
                                product.slug,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[13px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] inline-flex items-center gap-1 truncate"
                            >
                              <span className="truncate">{product.name}</span>
                              <ArrowUpRightIcon className="w-3 h-3 shrink-0" />
                            </a>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                                product.isExpired
                                  ? "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-[var(--dash-border)]"
                                  : "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                              }`}
                            >
                              {product.isExpired ? "Expired" : "Active"}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                            <Link
                              href={`/admin/stores/${product.store.id}`}
                              className="hover:underline"
                            >
                              {product.store.storeName}
                            </Link>{" "}
                            · {formatPrice(product.price)}
                            {product.exploreCategory
                              ? ` · ${product.exploreCategory.name}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap lg:shrink-0">
                        <input
                          type="date"
                          aria-label={`Spotlight expiry for ${product.name}`}
                          value={draftUntil}
                          disabled={isBusy}
                          onChange={(e) =>
                            setProductUntilDrafts((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          className="h-9 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-2.5 text-[12px] tabular-nums text-[var(--dash-ink)]"
                        />

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleSpotlightMutation(
                              "product",
                              product.id,
                              {
                                isFeatured: true,
                                featuredOrder: product.featuredOrder ?? idx,
                                featuredUntil: draftUntil || null,
                              },
                              "Expiry saved",
                            )
                          }
                          className="dash-btn-secondary h-9 px-3 text-[12px] disabled:opacity-50"
                        >
                          Save date
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleSpotlightMutation(
                              "product",
                              product.id,
                              { isFeatured: false },
                              "Product unpinned",
                            )
                          }
                          className="dash-btn-secondary h-9 px-3 text-[12px] text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                        >
                          Unpin
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pinned Stores */}
          <section className="dash-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="dash-section-title flex items-center gap-2">
                  <StoreIcon
                    className="w-4 h-4 text-[var(--dash-brand)]"
                    strokeWidth={1.75}
                  />
                  <span>Spotlight Stores ({spotlight.stores.length})</span>
                </h2>
                <p className="dash-body-sm mt-0.5">
                  Featured stores displayed in the Explore Featured Stores rail
                  and directory.
                </p>
              </div>

              {spotlight.eligibleStores.length > 0 && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="w-full sm:w-64">
                    <FloatingLabelSelect
                      name="pinStoreId"
                      value={pinStoreId}
                      onChange={(val) => setPinStoreId(String(val))}
                      placeholder="Select store to feature"
                      options={[
                        { value: "", label: "Select active store..." },
                        ...spotlight.eligibleStores.map((s) => ({
                          value: s.id,
                          label: `${s.label} (${s.secondary})`,
                        })),
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!pinStoreId || busyKey !== null}
                    onClick={() => {
                      const targetId = pinStoreId;
                      setPinStoreId("");
                      void handleSpotlightMutation(
                        "store",
                        targetId,
                        {
                          isFeatured: true,
                          featuredOrder: spotlight.stores.length,
                        },
                        "Store pinned",
                      );
                    }}
                    className="dash-btn-primary h-10 px-4 text-[12.5px] shrink-0 disabled:opacity-50"
                  >
                    Pin
                  </button>
                </div>
              )}
            </div>

            {spotlight.stores.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-center dash-body-sm">
                No stores are currently featured in Explore Spotlight.
              </div>
            ) : (
              <div className="divide-y divide-[var(--dash-border)] border border-[var(--dash-border)] rounded-[12px] overflow-hidden">
                {spotlight.stores.map((store, idx) => {
                  const isBusy =
                    busyKey === `store-${store.id}` ||
                    busyKey === "reorder-store";
                  const draftUntil = storeUntilDrafts[store.id] ?? "";

                  return (
                    <div
                      key={store.id}
                      className="p-3.5 bg-[var(--dash-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || isBusy}
                            onClick={() =>
                              void handleMoveSpotlight("store", idx, -1)
                            }
                            aria-label={`Move ${store.storeName} up`}
                            className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronDownIcon
                              className="w-4 h-4 rotate-180"
                              strokeWidth={1.75}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={
                              idx === spotlight.stores.length - 1 || isBusy
                            }
                            onClick={() =>
                              void handleMoveSpotlight("store", idx, 1)
                            }
                            aria-label={`Move ${store.storeName} down`}
                            className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronDownIcon
                              className="w-4 h-4"
                              strokeWidth={1.75}
                            />
                          </button>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                              #{idx + 1}
                            </span>
                            <Link
                              href={`/admin/stores/${store.id}`}
                              className="text-[13px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate"
                            >
                              {store.storeName}
                            </Link>
                            <a
                              href={getStoreUrl(store.slug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)]"
                            >
                              <span>/{store.slug}</span>
                              <ArrowUpRightIcon className="w-3 h-3" />
                            </a>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                                store.suspendedAt
                                  ? "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]"
                                  : store.isExpired
                                    ? "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-[var(--dash-border)]"
                                    : "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                              }`}
                            >
                              {store.suspendedAt
                                ? "Suspended"
                                : store.isExpired
                                  ? "Expired"
                                  : "Active"}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                            {store.nicheName} · {store.productsCount} live
                            products
                            {store.maintenanceMode ? " · Maintenance mode" : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap lg:shrink-0">
                        <input
                          type="date"
                          aria-label={`Spotlight expiry for ${store.storeName}`}
                          value={draftUntil}
                          disabled={isBusy}
                          onChange={(e) =>
                            setStoreUntilDrafts((prev) => ({
                              ...prev,
                              [store.id]: e.target.value,
                            }))
                          }
                          className="h-9 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-2.5 text-[12px] tabular-nums text-[var(--dash-ink)]"
                        />

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleSpotlightMutation(
                              "store",
                              store.id,
                              {
                                isFeatured: true,
                                featuredOrder: store.featuredOrder ?? idx,
                                featuredUntil: draftUntil || null,
                              },
                              "Expiry saved",
                            )
                          }
                          className="dash-btn-secondary h-9 px-3 text-[12px] disabled:opacity-50"
                        >
                          Save date
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleSpotlightMutation(
                              "store",
                              store.id,
                              { isFeatured: false },
                              "Store unpinned",
                            )
                          }
                          className="dash-btn-secondary h-9 px-3 text-[12px] text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                        >
                          Unpin
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <ExploreCategoryModal
        target={categoryModalTarget}
        onClose={() => setCategoryModalTarget(null)}
        onSaved={(mode, saved) => {
          setCategories((prev) =>
            mode === "create"
              ? [...prev, saved]
              : prev.map((c) => (c.id === saved.id ? saved : c)),
          );
          showToast(
            mode === "create" ? "Category created" : "Category updated",
            `${saved.name} is saved.`,
            "success",
          );
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDeleteCategory()}
        title="Delete Explore category"
        description={
          deleteTarget ? (
            <>
              Delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget.name}
              </span>
              ? Products mapped to it will revert to their store&apos;s default
              niche.
            </>
          ) : (
            ""
          )
        }
        confirmText="Delete category"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-4 h-4" strokeWidth={1.75} />}
      />
    </div>
  );
}

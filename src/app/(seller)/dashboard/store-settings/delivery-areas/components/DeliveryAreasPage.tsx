"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  TruckIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import PageLoader from "@/src/components/PageLoader";
import { useToast } from "@/src/context/ToastContext";
import {
  createDeliveryAreaAction,
  deleteDeliveryAreaAction,
  getDeliveryAreasAction,
  updateDeliveryAreaAction,
} from "@/src/actions/deliveryArea.actions";
import {
  CatalogErrorState,
  DashSwitch,
} from "../../../product/components/CatalogPrimitives";

interface AreaError {
  location?: string;
  deliveryFee?: string;
}

interface DeliveryAreaRow {
  id: string;
  location: string;
  deliveryFee: string;
  isActive: boolean;
  ordersCount: number;
  isNew?: boolean;
}

const newAreaId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

function hasRowChanged(current: DeliveryAreaRow, saved?: DeliveryAreaRow) {
  if (!saved || current.isNew) return true;
  return (
    current.location.trim() !== saved.location.trim() ||
    current.deliveryFee.trim() !== saved.deliveryFee.trim() ||
    current.isActive !== saved.isActive
  );
}

const DeliveryAreasPage = () => {
  const { showToast } = useToast();
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryAreaRow[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState<DeliveryAreaRow[]>([]);
  const [errors, setErrors] = useState<Record<string, AreaError>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [updating, setUpdating] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    target: DeliveryAreaRow | null;
  }>({ open: false, target: null });
  const [isDeleting, setIsDeleting] = useState(false);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const loading = loadedTick !== refreshTick;

  const retryFetch = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchDeliveryAreas = async () => {
      try {
        const result = await getDeliveryAreasAction();
        if (cancelled) return;
        if (!result.success) {
          setLoadError(result.error || "Failed to load delivery areas.");
          return;
        }
        const areas: DeliveryAreaRow[] = result.areas.map((area) => ({
          id: area.id,
          location: area.location,
          deliveryFee: String(area.deliveryFee),
          isActive: area.isActive,
          ordersCount: area._count?.orders ?? 0,
          isNew: false,
        }));
        setDeliveryAreas(areas);
        setSavedSnapshot(areas);
        setErrors({});
        setLoadError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to load delivery areas.",
        );
      } finally {
        if (!cancelled) {
          setLoadedTick(refreshTick);
        }
      }
    };
    void fetchDeliveryAreas();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const savedById = useMemo(() => {
    const map = new Map<string, DeliveryAreaRow>();
    for (const area of savedSnapshot) {
      map.set(area.id, area);
    }
    return map;
  }, [savedSnapshot]);

  const hasUnsavedChanges = useMemo(() => {
    if (deliveryAreas.length !== savedSnapshot.length) return true;
    return deliveryAreas.some((area) =>
      hasRowChanged(area, savedById.get(area.id)),
    );
  }, [deliveryAreas, savedSnapshot.length, savedById]);

  const filteredAreas = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return deliveryAreas;
    return deliveryAreas.filter((area) =>
      area.location.toLowerCase().includes(query),
    );
  }, [deliveryAreas, searchQuery]);

  const summary = useMemo(() => {
    const activeAreas = deliveryAreas.filter((area) => area.isActive);
    const totalOrders = deliveryAreas.reduce(
      (sum, area) => sum + area.ordersCount,
      0,
    );
    const validFees = activeAreas
      .map((area) => {
        const feeStr = area.deliveryFee.trim();
        if (!feeStr || !/^\d+(\.\d{0,2})?$/.test(feeStr)) return null;
        return parseFloat(feeStr);
      })
      .filter((fee): fee is number => fee !== null);

    let feeRange = "—";
    if (validFees.length > 0) {
      const min = Math.min(...validFees);
      const max = Math.max(...validFees);
      if (min === 0 && max === 0) {
        feeRange = "Free";
      } else if (min === max) {
        feeRange = `₦${min.toLocaleString("en-NG")}`;
      } else {
        feeRange = `₦${min.toLocaleString("en-NG")} – ₦${max.toLocaleString("en-NG")}`;
      }
    }

    return {
      activeCount: activeAreas.length,
      totalCount: deliveryAreas.length,
      totalOrders,
      feeRange,
    };
  }, [deliveryAreas]);

  const validateArea = (
    area: DeliveryAreaRow,
    duplicateLocations: Set<string>,
  ): AreaError => {
    const rowErrors: AreaError = {};
    const trimmedLocation = area.location.trim();
    if (!trimmedLocation) {
      rowErrors.location = "Location is required";
    } else if (duplicateLocations.has(trimmedLocation.toLowerCase())) {
      rowErrors.location = "Duplicate location name";
    }

    const feeStr = area.deliveryFee.trim();
    if (!feeStr) {
      rowErrors.deliveryFee = "Fee is required";
    } else if (!/^\d+(\.\d{0,2})?$/.test(feeStr)) {
      rowErrors.deliveryFee = "Enter a valid amount";
    } else {
      const feeNum = parseFloat(feeStr);
      if (feeNum < 0) {
        rowErrors.deliveryFee = "Must be 0 or greater";
      }
    }

    return rowErrors;
  };

  const handleAddNewArea = () => {
    const id = newAreaId();
    const newArea: DeliveryAreaRow = {
      id,
      location: "",
      deliveryFee: "",
      isActive: true,
      ordersCount: 0,
      isNew: true,
    };
    setSearchQuery("");
    setDeliveryAreas((prev) => [...prev, newArea]);
    requestAnimationFrame(() => {
      inputRefs.current[id]?.focus();
    });
  };

  const handleInputChange = (
    id: string,
    field: "location" | "deliveryFee",
    value: string,
  ) => {
    setDeliveryAreas((prev) =>
      prev.map((area) => (area.id === id ? { ...area, [field]: value } : area)),
    );
    if (errors[id]?.[field]) {
      setErrors((prev) => ({
        ...prev,
        [id]: { ...prev[id], [field]: undefined },
      }));
    }
  };

  const handleToggleActive = (id: string) => {
    setDeliveryAreas((prev) =>
      prev.map((area) =>
        area.id === id ? { ...area, isActive: !area.isActive } : area,
      ),
    );
  };

  const handleDeleteClick = (area: DeliveryAreaRow) => {
    if (area.isNew) {
      setDeliveryAreas((prev) => prev.filter((a) => a.id !== area.id));
      setErrors((prev) => {
        if (!prev[area.id]) return prev;
        const next = { ...prev };
        delete next[area.id];
        return next;
      });
      return;
    }
    setDeleteModal({ open: true, target: area });
  };

  const confirmDelete = async () => {
    const target = deleteModal.target;
    if (!target) return;
    setIsDeleting(true);
    try {
      const result = await deleteDeliveryAreaAction(target.id);
      if (!result.success) {
        showToast("Error", result.error, "error");
        return;
      }
      setDeliveryAreas((prev) => prev.filter((a) => a.id !== target.id));
      setSavedSnapshot((prev) => prev.filter((a) => a.id !== target.id));
      setErrors((prev) => {
        if (!prev[target.id]) return prev;
        const next = { ...prev };
        delete next[target.id];
        return next;
      });
      setDeleteModal((m) => ({ ...m, open: false }));
      showToast("Deleted", "Delivery area removed.", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to delete delivery area.",
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDiscard = () => {
    if (updating || !hasUnsavedChanges) return;
    setDeliveryAreas(savedSnapshot);
    setErrors({});
  };

  const handleSaveBatch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (updating || !hasUnsavedChanges) return;

    setUpdating(true);
    setErrors({});

    const locationCounts = new Map<string, number>();
    for (const area of deliveryAreas) {
      const normalized = area.location.trim().toLowerCase();
      if (normalized) {
        locationCounts.set(normalized, (locationCounts.get(normalized) ?? 0) + 1);
      }
    }
    const duplicateLocations = new Set<string>();
    for (const [loc, count] of locationCounts.entries()) {
      if (count > 1) duplicateLocations.add(loc);
    }

    const validationErrors: Record<string, AreaError> = {};
    for (const area of deliveryAreas) {
      const areaErrors = validateArea(area, duplicateLocations);
      if (Object.keys(areaErrors).length > 0) {
        validationErrors[area.id] = areaErrors;
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setUpdating(false);
      showToast("Error", "Please fix the highlighted fields before saving.", "error");
      return;
    }

    const processedAreas: DeliveryAreaRow[] = [];
    const nextSnapshotMap = new Map<string, DeliveryAreaRow>(
      savedSnapshot.map((item) => [item.id, item]),
    );

    const persistPartialProgress = () => {
      if (processedAreas.length === 0) return;
      const merged = [
        ...processedAreas,
        ...deliveryAreas.slice(processedAreas.length),
      ];
      setDeliveryAreas(merged);
      setSavedSnapshot(
        deliveryAreas
          .map((row, idx) =>
            idx < processedAreas.length
              ? processedAreas[idx]
              : nextSnapshotMap.get(row.id),
          )
          .filter((row): row is DeliveryAreaRow => Boolean(row && !row.isNew)),
      );
    };

    try {
      for (const area of deliveryAreas) {
        const saved = nextSnapshotMap.get(area.id);
        if (!hasRowChanged(area, saved)) {
          processedAreas.push(area);
          continue;
        }

        const payload = {
          location: area.location.trim(),
          deliveryFee: area.deliveryFee.trim(),
          isActive: area.isActive,
        };

        const result = area.isNew
          ? await createDeliveryAreaAction(payload)
          : await updateDeliveryAreaAction(area.id, payload);

        if (!result.success) {
          persistPartialProgress();
          showToast("Error", result.error, "error");
          return;
        }

        const savedRow: DeliveryAreaRow = {
          id: result.area.id,
          location: result.area.location,
          deliveryFee: String(result.area.deliveryFee),
          isActive: result.area.isActive,
          ordersCount: area.ordersCount,
          isNew: false,
        };
        processedAreas.push(savedRow);
        nextSnapshotMap.set(savedRow.id, savedRow);
      }

      setDeliveryAreas(processedAreas);
      setSavedSnapshot(processedAreas);
      showToast("Success", "Delivery areas saved successfully!", "success");
    } catch (err: unknown) {
      persistPartialProgress();
      showToast(
        "Error",
        err instanceof Error
          ? err.message
          : "Failed to save some changes. Please try again.",
        "error",
      );
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading delivery areas..." />;
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
        <div className="dash-card shadow-none overflow-hidden">
          <CatalogErrorState
            title="Could not load delivery areas"
            message={loadError}
            onRetry={retryFetch}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8 space-y-5">
      {/* Page Header */}
      <section className="space-y-3">
        <Link
          href="/dashboard/store-settings"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] transition-colors"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Store settings</span>
        </Link>

        <div className="flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <p className="dash-overline">Shipping &amp; fulfillment</p>
            <h1 className="dash-title mt-1">Delivery areas</h1>
            <p className="dash-body-sm mt-1">
              Manage delivery zones and fees for checkout.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddNewArea}
            disabled={updating}
            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap disabled:opacity-50"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>Add zone</span>
          </button>
        </div>
      </section>

      {/* Main 12-Column Workspace */}
      <form
        onSubmit={handleSaveBatch}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left Column — Delivery Zones List */}
        <section className="lg:col-span-8 dash-card shadow-none overflow-hidden">
          <div className="px-4 md:px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              
              <div className="min-w-0">
                <h2 className="dash-section-title">Delivery zones</h2>
                <p className="dash-caption mt-0.5">
                  Customers choose from active zones at checkout
                </p>
              </div>
            </div>

            <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] shrink-0">
              {deliveryAreas.length}{" "}
              {deliveryAreas.length === 1 ? "zone" : "zones"}
            </span>
          </div>

          {deliveryAreas.length > 3 && (
            <div className="px-4 md:px-5 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/60">
              <div className="relative">
                <SearchIcon
                  className="w-4 h-4 text-[var(--dash-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.6}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter delivery zones..."
                  aria-label="Filter delivery zones"
                  className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--dash-brand)]/15 text-[16px] sm:text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] transition-[border-color,box-shadow] duration-150"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear filter"
                    className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] absolute right-2 top-1/2 -translate-y-1/2 transition-colors"
                  >
                    <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>
          )}

          {deliveryAreas.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/illustrations/location.svg"
                alt=""
                aria-hidden="true"
                width={641}
                height={621}
                className="w-28 sm:w-32 h-auto"
              />
              <h3 className="dash-section-title mt-4">No delivery zones yet</h3>
              <p className="dash-body-sm mt-1 max-w-sm">
                Add the cities or neighborhoods you ship to and set a flat
                delivery fee for each.
              </p>
              <button
                type="button"
                onClick={handleAddNewArea}
                className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5 mt-4"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>Add your first zone</span>
              </button>
            </div>
          ) : filteredAreas.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-12 px-4">
              <p className="dash-section-title">No matching zones</p>
              <p className="dash-body-sm mt-1">
                No delivery zones match &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="dash-btn-secondary shadow-none h-9 px-4 mt-4"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="p-4 md:p-5 space-y-3.5">
              {filteredAreas.map((area) => {
                const zoneIndex =
                  deliveryAreas.findIndex((item) => item.id === area.id) + 1;
                const parsedFee =
                  area.deliveryFee.trim() &&
                  /^\d+(\.\d{0,2})?$/.test(area.deliveryFee.trim())
                    ? parseFloat(area.deliveryFee.trim())
                    : null;

                return (
                  <div
                    key={area.id}
                    className={`rounded-[12px] p-3.5 sm:p-4 border transition-colors duration-150 ${
                      area.isNew
                        ? "border-dashed border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]/30"
                        : area.isActive
                          ? "border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/50"
                          : "border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/35 opacity-80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center flex-wrap gap-2 min-w-0">
                        <span className="text-[12px] font-medium tabular-nums text-[var(--dash-ink-tertiary)]">
                          Zone {zoneIndex}
                        </span>

                        {area.isNew ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]">
                            New
                          </span>
                        ) : area.isActive ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]">
                            Paused
                          </span>
                        )}

                        {parsedFee === 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                            Free delivery
                          </span>
                        )}

                        {area.ordersCount > 0 && (
                          <span className="dash-caption tabular-nums">
                            · {area.ordersCount}{" "}
                            {area.ordersCount === 1 ? "order" : "orders"}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <DashSwitch
                          checked={area.isActive}
                          onChange={() => handleToggleActive(area.id)}
                          ariaLabel={`Toggle ${area.location || `Zone ${zoneIndex}`} active`}
                          disabled={updating}
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(area)}
                          disabled={
                            updating ||
                            (isDeleting && deleteModal.target?.id === area.id)
                          }
                          aria-label={`Remove ${area.location || `Zone ${zoneIndex}`}`}
                          className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] disabled:opacity-50"
                        >
                          <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-7">
                        <FloatingLabelInput
                          ref={(el) => {
                            inputRefs.current[area.id] = el;
                          }}
                          id={`location-${area.id}`}
                          name={`location-${area.id}`}
                          placeholder="Location (e.g. Lagos Island)"
                          value={area.location}
                          onChange={(e) =>
                            handleInputChange(
                              area.id,
                              "location",
                              e.target.value,
                            )
                          }
                          error={errors[area.id]?.location}
                          disabled={updating}
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <FloatingLabelInput
                          id={`fee-${area.id}`}
                          name={`fee-${area.id}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          placeholder="Delivery fee (₦)"
                          value={area.deliveryFee}
                          onChange={(e) =>
                            handleInputChange(
                              area.id,
                              "deliveryFee",
                              e.target.value,
                            )
                          }
                          error={errors[area.id]?.deliveryFee}
                          disabled={updating}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleAddNewArea}
                disabled={updating}
                className="w-full h-10 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/35 text-[13px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-[background-color,border-color,color,transform] duration-150 disabled:opacity-50"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>Add another zone</span>
              </button>
            </div>
          )}
        </section>

        {/* Right Column — Summary & Checkout Notes */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="dash-card shadow-none p-4 md:p-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                <TruckIcon className="w-4 h-4" strokeWidth={1.6} />
              </div>
              <h2 className="dash-section-title">Coverage summary</h2>
            </div>

            <div className="mt-4 pt-3.5 border-t border-[var(--dash-border)] space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--dash-ink-tertiary)]">
                  Active zones
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums ${
                    summary.activeCount > 0
                      ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                  }`}
                >
                  {summary.activeCount}/{summary.totalCount} active
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--dash-ink-tertiary)]">
                  Active fee range
                </span>
                <span className="font-medium tabular-nums text-[var(--dash-ink)]">
                  {summary.feeRange}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--dash-ink-tertiary)]">
                  Orders placed
                </span>
                <span className="font-medium tabular-nums text-[var(--dash-ink)]">
                  {summary.totalOrders.toLocaleString("en-NG")}
                </span>
              </div>
            </div>
          </section>

          <section className="dash-card shadow-none divide-y divide-[var(--dash-border)]">
            <div className="p-4 md:p-5 space-y-2">
              <h2 className="dash-section-title">How fees work</h2>
              <p className="dash-body-sm">
                Customers select an active delivery zone at checkout, and its
                flat fee is added to their order total. Set a fee to{" "}
                <span className="font-medium text-[var(--dash-ink)]">0</span>{" "}
                for free delivery, or pause a zone to hide it without losing
                order history.
              </p>
            </div>

            <div className="p-4 md:p-5 space-y-2.5">
              <Link
                href="/dashboard/store-details"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span>Store details</span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>

              <Link
                href="/dashboard/store-settings"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span>All store settings</span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>
            </div>
          </section>
        </aside>

        {/* Bottom Save Bar */}
        <div className="lg:col-span-12 dash-card shadow-none px-4 md:px-5 py-3.5 flex items-center justify-between gap-3">
          {hasUnsavedChanges ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[var(--dash-warning)] shrink-0" />
              <span className="text-[12.5px] font-medium text-[var(--dash-warning)] min-w-0">
                You have unsaved changes.
              </span>
            </div>
          ) : (
            <span className="dash-caption min-w-0">All changes are saved.</span>
          )}

          <div className="flex items-center justify-end gap-2 shrink-0">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={updating}
                className="dash-btn-secondary shadow-none h-9 px-3 sm:px-3.5 whitespace-nowrap disabled:opacity-50"
              >
                Discard
              </button>
            )}
            <button
              type="submit"
              disabled={updating || !hasUnsavedChanges}
              className="dash-btn-primary shadow-none h-9 px-3.5 sm:px-4 whitespace-nowrap disabled:opacity-50"
            >
              {updating ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </form>

      <ConfirmationModal
        isOpen={deleteModal.open}
        onClose={() =>
          !isDeleting && setDeleteModal((m) => ({ ...m, open: false }))
        }
        onConfirm={confirmDelete}
        title="Delete delivery area?"
        description={
          <>
            Remove{" "}
            <span className="font-semibold text-[var(--dash-ink)]">
              {deleteModal.target?.location || "this delivery zone"}
            </span>{" "}
            from your store?
            {(deleteModal.target?.ordersCount ?? 0) > 0 &&
              " Past orders will keep their records, and customers will no longer see this option at checkout."}
          </>
        }
        confirmText="Delete area"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={isDeleting}
        icon={<Trash2Icon className="w-5 h-5" />}
      />
    </div>
  );
};

export default DeliveryAreasPage;

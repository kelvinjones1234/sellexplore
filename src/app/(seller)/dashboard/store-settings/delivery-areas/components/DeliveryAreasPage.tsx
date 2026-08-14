"use client";

import React, { useState, useEffect } from "react";
import { AlertCircleIcon, ChevronDownIcon, Loader2Icon, MapPinIcon, PlusIcon, Trash2Icon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import Link from "next/link";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import PageLoader from "@/src/components/PageLoader";
import { useToast } from "@/src/context/ToastContext";
import {
  getDeliveryAreasAction,
  createDeliveryAreaAction,
  updateDeliveryAreaAction,
  deleteDeliveryAreaAction,
} from "@/src/actions/deliveryArea.actions";

// --- Interfaces ---
interface AreaError {
  location?: string;
  deliveryFee?: string;
}

interface DeliveryAreaRow {
  id: string;
  location: string;
  deliveryFee: string;
  isNew?: boolean;
}

const newAreaId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

// --- Main Component ---
const DeliveryAreasPage = () => {
  const { showToast } = useToast();
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryAreaRow[]>([]);
  const [errors, setErrors] = useState<Record<string, AreaError>>({});
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isZonesOpen, setIsZonesOpen] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<DeliveryAreaRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fetchDeliveryAreas = async () => {
      try {
        setLoading(true);
        const result = await getDeliveryAreasAction();
        if (!result.success) {
          showToast("Error", result.error, "error");
          return;
        }
        const areas: DeliveryAreaRow[] = result.areas.map((area) => ({
          id: area.id,
          location: area.location,
          deliveryFee: String(area.deliveryFee),
          isNew: false,
        }));
        setDeliveryAreas(areas);
      } catch (err: unknown) {
        showToast(
          "Error",
          err instanceof Error ? err.message : "Failed to load delivery areas",
          "error",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchDeliveryAreas();
  }, [showToast]);

  const validateArea = (area: DeliveryAreaRow): AreaError => {
    const errors: AreaError = {};
    if (!area.location || !area.location.toString().trim()) {
      errors.location = "Location is required";
    }
    const feeStr = area.deliveryFee?.toString().trim();
    if (!feeStr) {
      errors.deliveryFee = "Fee is required";
    } else {
      if (!/^\d+(\.\d{0,2})?$/.test(feeStr)) {
        errors.deliveryFee = "Invalid number";
      } else {
        const feeNum = parseFloat(feeStr);
        if (feeNum < 0) errors.deliveryFee = "Must be > 0";
      }
    }
    return errors;
  };

  const handleAddNewArea = () => {
    const newArea: DeliveryAreaRow = {
      id: newAreaId(),
      location: "",
      deliveryFee: "",
      isNew: true,
    };
    setDeliveryAreas((prev) => [...prev, newArea]);
    setHasUnsavedChanges(true);
  };

  const handleInputChange = (
    id: string,
    field: "location" | "deliveryFee",
    value: string,
  ) => {
    setDeliveryAreas((prev) =>
      prev.map((area) => (area.id === id ? { ...area, [field]: value } : area)),
    );
    setHasUnsavedChanges(true);
    if (errors[id]?.[field]) {
      setErrors((prev) => ({
        ...prev,
        [id]: { ...prev[id], [field]: undefined },
      }));
    }
  };

  const handleDeleteClick = (area: DeliveryAreaRow) => {
    if (area.isNew) {
      setDeliveryAreas((prev) => prev.filter((a) => a.id !== area.id));
      setHasUnsavedChanges(true);
      return;
    }
    setDeleteTarget(area);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const result = await deleteDeliveryAreaAction(deleteTarget.id);
      if (!result.success) {
        showToast("Error", result.error, "error");
        return;
      }
      setDeliveryAreas((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      showToast("Deleted", "Delivery area removed", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to delete area",
        "error",
      );
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleSaveBatch = async () => {
    setUpdating(true);
    setErrors({});

    let hasErrors = false;
    const newErrors: Record<string, AreaError> = {};

    deliveryAreas.forEach((area) => {
      const areaErrors = validateArea(area);
      if (Object.keys(areaErrors).length > 0) {
        newErrors[area.id] = areaErrors;
        hasErrors = true;
      }
    });

    if (hasErrors) {
      setErrors(newErrors);
      setUpdating(false);
      showToast("Error", "Please fix errors before saving.", "error");
      return;
    }

    try {
      const savedAreas: DeliveryAreaRow[] = [];
      for (const area of deliveryAreas) {
        const payload = {
          location: area.location.trim(),
          deliveryFee: area.deliveryFee.toString().trim(),
        };

        const result = area.isNew
          ? await createDeliveryAreaAction(payload)
          : await updateDeliveryAreaAction(area.id, payload);

        if (!result.success) {
          showToast("Error", result.error, "error");
          return;
        }

        savedAreas.push({
          id: result.area.id,
          location: result.area.location,
          deliveryFee: String(result.area.deliveryFee),
          isNew: false,
        });
      }
      setDeliveryAreas(savedAreas);
      setHasUnsavedChanges(false);
      showToast("Success", "Delivery areas saved successfully!", "success");
    } catch (err: unknown) {
      console.error("Batch save error:", err);
      showToast(
        "Error",
        "Failed to save some changes. Please try again.",
        "error",
      );
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading delivery areas..." />;
  }

  const savedAreaCount = deliveryAreas.filter((area) => !area.isNew).length;
  const canCollapse = savedAreaCount >= 2;

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-4 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Delivery Areas</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-warning)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-12 px-4 py-8 bg-[var(--color-bg-secondary)]">
        <div className="max-w-xl mx-auto">
          <div className="text-center mt-6 mb-4">
            <h2 className="font-semibold text-[var(--color-text-primary)]">
              Delivery Logistics
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              Manage your delivery zones and shipping fees.
            </p>
          </div>

          {/* Collapsible section: Delivery Zones */}
          <div className="mt-4 flex flex-col gap-4">
            <div>
              <button
                onClick={() => canCollapse && setIsZonesOpen(!isZonesOpen)}
                className={`w-full text-left text-sm py-3 text-[var(--color-text-primary)] font-semibold flex justify-between items-center ${
                  canCollapse ? "cursor-pointer" : ""
                }`}
              >
                <span className="flex items-center gap-2">
                  <MapPinIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
                  Delivery Zones
                </span>
                {canCollapse && (
                  <ChevronDownIcon
                    className={`w-5 h-5 transition-transform ${
                      isZonesOpen ? "rotate-180" : ""
                    }`}
                  />
                )}
              </button>

              {(isZonesOpen || !canCollapse) && (
                <div className="py-2 space-y-3">
                  {deliveryAreas.length === 0 ? (
                    <div className="text-center py-10 border-2 border-dashed border-[var(--color-border-strong)] rounded-xl">
                      <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-full flex items-center justify-center mx-auto mb-3">
                        <MapPinIcon className="w-6 h-6 text-[var(--color-text-muted)]" />
                      </div>
                      <h3 className="text-sm font-medium text-[var(--color-text-primary)]">
                        No delivery areas yet
                      </h3>
                      <p className="text-xs text-[var(--color-text-secondary)] mt-1 mb-4">
                        Add your first location to get started.
                      </p>
                      <button
                        onClick={handleAddNewArea}
                        className="text-sm font-medium text-[var(--color-brand-primary)] hover:underline"
                      >
                        Create Area
                      </button>
                    </div>
                  ) : (
                    <>
                      {deliveryAreas.map((area) => (
                        <div
                          key={area.id}
                          className={`flex items-start gap-3 p-2 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border-strong)] transition-all ${
                            area.isNew
                              ? "border-dashed border-[var(--color-brand-primary)]"
                              : "hover:border-[var(--color-border-strong)]"
                          }`}
                        >
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center justify-between">
                              {area.isNew ? (
                                <span className="px-2 py-0.5 bg-[var(--color-brand-primary)] text-white text-[10px] rounded-lg">
                                  New
                                </span>
                              ) : (
                                <span />
                              )}
                              <button
                                onClick={() => handleDeleteClick(area)}
                                disabled={
                                  isDeleting && deleteTarget?.id === area.id
                                }
                                className="flex items-center justify-center h-8 w-8 text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors rounded-lg"
                                title="Remove area"
                              >
                                {isDeleting && deleteTarget?.id === area.id ? (
                                  <Loader2Icon className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2Icon className="w-4 h-4" />
                                )}
                              </button>
                            </div>

                            <FloatingLabelInput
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
                            />
                            {errors[area.id]?.location && (
                              <p className="text-xs text-[var(--color-danger)] mt-1 flex items-center gap-1">
                                <AlertCircleIcon className="w-3 h-3" />
                                {errors[area.id]?.location}
                              </p>
                            )}

                            <FloatingLabelInput
                              type="number"
                              name={`fee-${area.id}`}
                              placeholder="Delivery Fee (₦)"
                              value={area.deliveryFee}
                              onChange={(e) =>
                                handleInputChange(
                                  area.id,
                                  "deliveryFee",
                                  e.target.value,
                                )
                              }
                            />
                            {errors[area.id]?.deliveryFee && (
                              <p className="text-xs text-[var(--color-danger)] mt-1 flex items-center gap-1">
                                <AlertCircleIcon className="w-3 h-3" />
                                {errors[area.id]?.deliveryFee}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        onClick={handleAddNewArea}
                        className="bg-[var(--color-bg-secondary)] text-[var(--color-brand-primary)] py-2 rounded-lg text-sm font-semibold mt-2 flex items-center gap-2 hover:text-[var(--color-brand-hover)] w-full justify-center cursor-pointer"
                      >
                        <PlusIcon className="w-4 h-4" />
                        Add Area
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <div className="sticky bottom-0 bg-[var(--color-bg-surface)] border-t border-[var(--color-border-default)] py-4 px-6 z-10">
        <div className="max-w-xl mx-auto flex justify-between items-center">
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Unsaved changes will be lost.
          </span>
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors cursor-pointer disabled:opacity-70"
            onClick={handleSaveBatch}
            disabled={updating || !hasUnsavedChanges}
          >
            {updating && <Loader2Icon className="w-4 h-4 animate-spin" />}
            {updating ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Delivery Area"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {deleteTarget?.location}
            </span>
            ?
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
        icon={<Trash2Icon className="w-5 h-5" />}
      />
    </div>
  );
};

export default DeliveryAreasPage;

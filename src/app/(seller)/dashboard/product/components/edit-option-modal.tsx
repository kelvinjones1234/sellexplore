"use client";

import React, { useState, useEffect } from "react";
import {
  LayoutTemplateIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import { getOptionTemplatesAction } from "@/src/actions/add-product.actions";
import {
  createProductOptionAction,
  updateProductOptionAction,
} from "@/src/actions/manage-product.actions";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import FancySelect from "../add-product/components/fancy-select";
import { Product, ProductOption } from "../product.types";
import {
  CatalogModal,
  DashSwitch,
} from "./catalog-primitives";

interface OptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (option: ProductOption) => void;
  initialOption?: Product;
}

const OptionModal: React.FC<OptionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialOption,
}) => {
  const { showToast } = useToast();

  const [optionNames, setOptionNames] = useState<
    { option: string; price: string }[]
  >(
    initialOption?.options?.[0]?.options?.map((opt) => {
      const [option, price] = opt.includes(":") ? opt.split(":") : [opt, ""];
      return { option: option || "", price: price || "" };
    }) || [{ option: "", price: "" }],
  );

  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(
    initialOption?.options?.[0]?.templateName || null,
  );
  const [saveAsTemplate, setSaveAsTemplate] = useState(
    initialOption?.options?.[0]?.asTemplate || false,
  );
  const [templateName, setTemplateName] = useState("");
  const [note, setNote] = useState(
    initialOption?.options?.[0]?.note?.note || "",
  );
  const [templateOptions, setTemplateOptions] = useState<
    { value: string; label: string; options: string[] }[]
  >([]);

  const [view, setView] = useState<"initial" | "existing" | "template">(
    initialOption?.options?.[0]?.templateName
      ? "template"
      : initialOption?.options?.[0]?.options?.length
        ? "existing"
        : "initial",
  );

  const [inputMode, setInputMode] = useState<"manual" | "template" | null>(
    initialOption?.options?.[0]?.templateName
      ? "template"
      : initialOption?.options?.[0]?.options?.length
        ? "manual"
        : null,
  );

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const fetchTemplates = async () => {
      try {
        const result = await getOptionTemplatesAction();
        if (!cancelled && result.success && result.templates) {
          setTemplateOptions(result.templates);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        console.error("Failed to load option templates:", err);
        setError("Failed to load option templates.");
        showToast("Error", "Failed to load option templates.", "error");
      }
    };
    fetchTemplates();
    return () => {
      cancelled = true;
    };
  }, [isOpen, showToast]);

  const handleOptionChange = (
    index: number,
    field: "option" | "price",
    value: string,
  ) => {
    const updated = [...optionNames];
    updated[index] = { ...updated[index], [field]: value };
    setOptionNames(updated);
    setInputMode("manual");
    setSelectedTemplate(null);
  };

  const handleAddField = () => {
    setOptionNames([...optionNames, { option: "", price: "" }]);
    setInputMode("manual");
    setSelectedTemplate(null);
  };

  const handleRemoveField = (index: number) => {
    if (optionNames.length <= 1) return;
    setOptionNames((prev) => prev.filter((_, i) => i !== index));
    setInputMode("manual");
    setSelectedTemplate(null);
  };

  const handleTemplateChange = (val: string) => {
    setSelectedTemplate(val);
    const template = templateOptions.find((tpl) => tpl.value === val);
    if (template) {
      setOptionNames(
        template.options?.length > 0
          ? template.options.map((opt) => {
              const [option, price] = opt.includes(":")
                ? opt.split(":")
                : [opt, ""];
              return { option: option || "", price: price || "" };
            })
          : [{ option: "", price: "" }],
      );
    }
    setInputMode("template");
  };

  const handleDone = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      let savedOption: {
        id?: string;
        options?: string[];
        templateName?: string | null;
        asTemplate?: boolean;
        note?: string | null;
      } | null = null;

      const productId = initialOption?.id || "";

      if (
        view === "existing" ||
        (view === "template" && inputMode === "manual")
      ) {
        const cleanedOptions = optionNames
          .filter((item) => item.option.trim() !== "")
          .map((item) => {
            if (item.option.includes(":")) {
              setError("Option name cannot contain ':'");
              throw new Error("Invalid option name");
            }
            if (item.price.trim() !== "" && isNaN(Number(item.price))) {
              setError("Price must be a valid number if provided");
              throw new Error("Invalid price");
            }
            return item.price.trim() === ""
              ? item.option.trim()
              : `${item.option.trim()}:${item.price.trim()}`;
          });

        if (cleanedOptions.length === 0 && note.trim()) {
          setError("A note requires at least one option.");
          setIsSubmitting(false);
          return;
        }

        if (saveAsTemplate && !templateName.trim()) {
          setError("Please provide a template name to save");
          setIsSubmitting(false);
          return;
        }

        const optionData = {
          productId,
          options: cleanedOptions,
          templateName: saveAsTemplate ? templateName : null,
          asTemplate: saveAsTemplate,
          note: note.trim() || null,
        };

        if (initialOption?.options?.[0]?.id) {
          const result = await updateProductOptionAction(
            initialOption.options[0].id,
            optionData,
          );
          if (!result.success) throw new Error(result.error || "Update failed");
          savedOption = result.data
            ? {
                id: result.data.id,
                options: result.data.options,
                templateName: result.data.templateName,
                asTemplate: result.data.asTemplate,
                note: result.data.note,
              }
            : null;
        } else {
          const result = await createProductOptionAction(optionData);
          if (!result.success) throw new Error(result.error || "Create failed");
          savedOption = result.data
            ? {
                id: result.data.id,
                options: result.data.options,
                templateName: result.data.templateName,
                asTemplate: result.data.asTemplate,
                note: result.data.note,
              }
            : null;
        }
      } else if (view === "template" && inputMode === "template") {
        if (!selectedTemplate) {
          setError("Please select a template");
          setIsSubmitting(false);
          return;
        }

        const selectedTemplateData = templateOptions.find(
          (tpl) => tpl.value === selectedTemplate,
        );

        if (!selectedTemplateData) {
          setError("Selected template not found");
          setIsSubmitting(false);
          return;
        }

        if (
          (!selectedTemplateData.options ||
            selectedTemplateData.options.length === 0) &&
          note.trim()
        ) {
          setError("A note requires at least one option from the template.");
          setIsSubmitting(false);
          return;
        }

        const optionData = {
          productId,
          options: selectedTemplateData.options || [],
          templateName: selectedTemplate,
          asTemplate: false,
          note: note.trim() || null,
        };

        if (initialOption?.options?.[0]?.id) {
          const result = await updateProductOptionAction(
            initialOption.options[0].id,
            optionData,
          );
          if (!result.success) throw new Error(result.error || "Update failed");
          savedOption = result.data
            ? {
                id: result.data.id,
                options: result.data.options,
                templateName: result.data.templateName,
                asTemplate: result.data.asTemplate,
                note: result.data.note,
              }
            : null;
        } else {
          const result = await createProductOptionAction(optionData);
          if (!result.success) throw new Error(result.error || "Create failed");
          savedOption = result.data
            ? {
                id: result.data.id,
                options: result.data.options,
                templateName: result.data.templateName,
                asTemplate: result.data.asTemplate,
                note: result.data.note,
              }
            : null;
        }
      } else {
        setError("Invalid option configuration");
        setIsSubmitting(false);
        return;
      }

      if (!savedOption?.id) {
        throw new Error("The option could not be saved.");
      }

      const newOption: ProductOption = {
        id: savedOption.id,
        productId,
        options: savedOption.options ?? [],
        templateName: savedOption.templateName || null,
        asTemplate: savedOption.asTemplate || false,
        note: savedOption.note?.trim()
          ? { note: savedOption.note.trim() }
          : undefined,
      };

      showToast("Success", "Option saved successfully", "success");
      onSave(newOption);
      onClose();
    } catch (err) {
      console.error("Failed to save option:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save option.";
      setError(errorMessage);
      showToast("Error", errorMessage, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedTemplateObj = templateOptions.find(
    (tpl) => tpl.value === selectedTemplate,
  );

  return (
    <CatalogModal
      isOpen={isOpen}
      onClose={onClose}
      title="Product options"
      subtitle="Define variants such as sizes, colors, or add-on prices."
      maxWidth="md"
      zIndexClass="z-[60]"
      disableClose={isSubmitting}
      footer={
        view !== "initial" ? (
          <>
            <button
              type="button"
              onClick={() => setView("initial")}
              disabled={isSubmitting}
              className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleDone}
              disabled={isSubmitting}
              className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : "Save options"}
            </button>
          </>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger)]/20 text-[12.5px] text-[var(--dash-danger)]">
            {error}
          </div>
        )}

        {view === "initial" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setView("existing");
                setSelectedTemplate(null);
                setOptionNames(
                  initialOption?.options?.[0]?.options?.map((opt) => {
                    const [option, price] = opt.includes(":")
                      ? opt.split(":")
                      : [opt, ""];
                    return { option: option || "", price: price || "" };
                  }) || [{ option: "", price: "" }],
                );
                setInputMode("manual");
              }}
              className="group flex flex-col items-center justify-center text-center p-5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] hover:border-[var(--dash-brand-border)] hover:bg-[var(--dash-brand-soft)]/50 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150"
            >
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-brand)] flex items-center justify-center mb-3">
                <PlusIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <span className="dash-item-title">Custom options</span>
              <span className="dash-caption mt-1">
                Edit or add product variants manually
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setView("template");
                setOptionNames([{ option: "", price: "" }]);
                setSelectedTemplate(null);
                setInputMode("template");
              }}
              className="group flex flex-col items-center justify-center text-center p-5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] hover:border-[var(--dash-brand-border)] hover:bg-[var(--dash-brand-soft)]/50 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150"
            >
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-brand)] flex items-center justify-center mb-3">
                <LayoutTemplateIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <span className="dash-item-title">Use template</span>
              <span className="dash-caption mt-1">
                Apply a previously saved option set
              </span>
            </button>
          </div>
        )}

        {view === "existing" && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <span className="block text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
                Variant values
              </span>
              {optionNames.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <FloatingLabelInput
                      id={`edit-option-${index}`}
                      type="text"
                      name={`option-${index}`}
                      placeholder={`Option ${index + 1} (e.g. Large)`}
                      value={item.option}
                      onChange={(e) =>
                        handleOptionChange(index, "option", e.target.value)
                      }
                    />
                  </div>
                  <div className="w-36 sm:w-40 shrink-0">
                    <FloatingLabelInput
                      id={`edit-price-${index}`}
                      type="text"
                      inputMode="decimal"
                      name={`price-${index}`}
                      placeholder="+NGN (Optional)"
                      value={item.price}
                      onChange={(e) =>
                        handleOptionChange(index, "price", e.target.value)
                      }
                      className="tabular-nums"
                    />
                  </div>
                  {optionNames.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveField(index)}
                      aria-label={`Remove option ${index + 1}`}
                      className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] transition-colors"
                    >
                      <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddField}
                className="dash-btn-secondary h-8 px-3 text-[12.5px] inline-flex items-center gap-1.5"
              >
                <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Add another</span>
              </button>
            </div>

            <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                    Save as template
                  </p>
                  <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                    Reuse this option set on other products
                  </p>
                </div>
                <DashSwitch
                  checked={saveAsTemplate}
                  onChange={() => setSaveAsTemplate(!saveAsTemplate)}
                  ariaLabel="Toggle save as template"
                />
              </div>

              {saveAsTemplate && (
                <FloatingLabelInput
                  id="edit-template-name"
                  type="text"
                  name="templateName"
                  placeholder="Template name"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                />
              )}
            </div>

            <FloatingLabelTextarea
              id="edit-opt-note"
              name="note"
              rows={2}
              placeholder="Option note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}

        {view === "template" && (
          <div className="space-y-4">
            <FancySelect
              name="template"
              floatingLabel="Saved template"
              options={templateOptions}
              value={selectedTemplate ?? ""}
              onChange={handleTemplateChange}
              placeholder="Select a template"
              margin="mb-0"
            />

            {selectedTemplateObj && (
              <div className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3">
                <p className="dash-overline mb-2">Included values</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTemplateObj.options.map((opt, idx) => {
                    const [name, price] = opt.includes(":")
                      ? opt.split(":")
                      : [opt, ""];
                    return (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[12px] font-medium text-[var(--dash-ink)]"
                      >
                        <span>{name}</span>
                        {price && (
                          <span className="text-[11px] tabular-nums text-[var(--dash-brand)]">
                            +NGN {price}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <FloatingLabelTextarea
              id="tpl-opt-note"
              name="note"
              rows={2}
              placeholder="Option note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}
      </div>
    </CatalogModal>
  );
};

export default OptionModal;

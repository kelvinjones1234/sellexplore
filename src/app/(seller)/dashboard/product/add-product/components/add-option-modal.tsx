"use client";

import React, { useState, useEffect } from "react";
import {
  LayoutTemplateIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { getOptionTemplatesAction } from "@/src/actions/add-product.actions";
import {
  CatalogModal,
  DashSwitch,
} from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import FancySelect from "./fancy-select";
import type { ProductOption } from "./add-product.types";

interface OptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (option: ProductOption) => void;
  initialOption: ProductOption | null;
}

const OptionModal: React.FC<OptionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialOption,
}) => {
  const [optionNames, setOptionNames] = useState<
    { option: string; price: string }[]
  >(
    initialOption?.options?.map((opt) => {
      const [option, price] = opt.includes(":") ? opt.split(":") : [opt, ""];
      return { option: option || "", price: price || "" };
    }) || [{ option: "", price: "" }],
  );

  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(
    initialOption?.template_name || null,
  );
  const [saveAsTemplate, setSaveAsTemplate] = useState(
    initialOption?.as_template || false,
  );
  const [templateName, setTemplateName] = useState(
    initialOption?.template_name || "",
  );
  const [note, setNote] = useState(initialOption?.note?.note || "");
  const [templateOptions, setTemplateOptions] = useState<
    { value: string; label: string; options: string[] }[]
  >([]);

  const [view, setView] = useState<"initial" | "new" | "template">(
    initialOption?.template_name
      ? "template"
      : initialOption
        ? "new"
        : "initial",
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const fetchTemplates = async () => {
      try {
        const result = await getOptionTemplatesAction();
        if (!cancelled && result.success) {
          setTemplateOptions(result.templates || []);
        }
      } catch (err) {
        console.error("Failed to load option templates:", err);
      }
    };

    fetchTemplates();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleOptionChange = (
    index: number,
    field: "option" | "price",
    value: string,
  ) => {
    const updated = [...optionNames];
    updated[index] = { ...updated[index], [field]: value };
    setOptionNames(updated);
    setSelectedTemplate(null);
    setError(null);
  };

  const handleAddField = () => {
    setOptionNames([...optionNames, { option: "", price: "" }]);
    setSelectedTemplate(null);
  };

  const handleRemoveField = (index: number) => {
    if (optionNames.length <= 1) return;
    setOptionNames((prev) => prev.filter((_, i) => i !== index));
    setSelectedTemplate(null);
  };

  const handleDone = () => {
    setError(null);

    if (view === "new") {
      for (const item of optionNames) {
        if (!item.option.trim()) continue;
        if (item.option.includes(":")) {
          setError("Option name cannot contain ':'");
          return;
        }
        if (item.price.trim() !== "" && isNaN(Number(item.price))) {
          setError("Price must be a valid number if provided");
          return;
        }
      }

      const cleanedOptions = optionNames
        .filter((item) => item.option.trim() !== "")
        .map((item) =>
          item.price.trim() === ""
            ? item.option.trim()
            : `${item.option.trim()}:${item.price.trim()}`,
        );

      if (cleanedOptions.length === 0) {
        setError("At least one option name is required");
        return;
      }

      if (saveAsTemplate && !templateName.trim()) {
        setError("Please provide a template name to save");
        return;
      }

      const newOption: ProductOption = {
        id: initialOption?.id || 0,
        product: initialOption?.product || 0,
        options: cleanedOptions,
        as_template: saveAsTemplate,
        template_name: saveAsTemplate ? templateName.trim() : null,
        note: note.trim()
          ? {
              id: initialOption?.note?.id || 0,
              product: 0,
              note: note.trim(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }
          : null,
      };

      onSave(newOption);
    } else if (view === "template") {
      if (!selectedTemplate) {
        setError("Please select a template");
        return;
      }

      const selectedTemplateData = templateOptions.find(
        (tpl) => tpl.value === selectedTemplate,
      );

      if (!selectedTemplateData) {
        setError("Selected template not found");
        return;
      }

      if (
        !selectedTemplateData.options ||
        selectedTemplateData.options.length === 0
      ) {
        setError("Selected template has no options or is invalid");
        return;
      }

      const newOption: ProductOption = {
        id: initialOption?.id || 0,
        product: initialOption?.product || 0,
        options: selectedTemplateData.options,
        as_template: false,
        template_name: selectedTemplateData.label,
        note: note.trim()
          ? {
              id: initialOption?.note?.id || 0,
              product: 0,
              note: note.trim(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }
          : null,
      };

      onSave(newOption);
    }

    onClose();
  };

  const selectedTemplateObj = templateOptions.find(
    (tpl) => tpl.value === selectedTemplate,
  );

  return (
    <CatalogModal
      isOpen={isOpen}
      onClose={onClose}
      title={initialOption ? "Edit product options" : "Add product options"}
      subtitle="Define variants such as sizes, colors, or add-on prices."
      maxWidth="md"
      zIndexClass="z-[60]"
      footer={
        view !== "initial" ? (
          <>
            <button
              type="button"
              onClick={() => {
                setView("initial");
                setError(null);
              }}
              className="dash-btn-secondary h-9 px-4"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="dash-btn-primary shadow-none h-9 px-4"
            >
              Done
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
                setView("new");
                setSelectedTemplate(null);
                setOptionNames([{ option: "", price: "" }]);
                setTemplateName("");
                setError(null);
              }}
              className="flex flex-col items-center justify-center text-center p-5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] hover:border-[var(--dash-brand-border)] hover:bg-[var(--dash-brand-soft)]/50 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150"
            >
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-brand)] flex items-center justify-center mb-3">
                <PlusIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <span className="dash-item-title">New option set</span>
              <span className="dash-caption mt-1">
                Create a custom set of product variants
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setView("template");
                setOptionNames([{ option: "", price: "" }]);
                setSaveAsTemplate(false);
                setTemplateName("");
                setError(null);
              }}
              className="flex flex-col items-center justify-center text-center p-5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] hover:border-[var(--dash-brand-border)] hover:bg-[var(--dash-brand-soft)]/50 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150"
            >
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-brand)] flex items-center justify-center mb-3">
                <LayoutTemplateIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <span className="dash-item-title">Use template</span>
              <span className="dash-caption mt-1">
                Select from saved option templates
              </span>
            </button>
          </div>
        )}

        {view === "new" && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <span className="block text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
                Variant values
              </span>
              {optionNames.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <FloatingLabelInput
                      id={`add-option-${index}`}
                      type="text"
                      name={`option-${index}`}
                      placeholder={`Option ${index + 1} (e.g. Medium)`}
                      value={item.option}
                      onChange={(e) =>
                        handleOptionChange(index, "option", e.target.value)
                      }
                    />
                  </div>
                  <div className="w-36 sm:w-40 shrink-0">
                    <FloatingLabelInput
                      id={`add-price-${index}`}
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
                    Reuse this option set on future products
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
                  id="add-template-name"
                  type="text"
                  name="templateName"
                  placeholder="Template name"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                />
              )}
            </div>

            <FloatingLabelTextarea
              id="add-opt-note"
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
              value={selectedTemplate || ""}
              onChange={(val: string) => {
                setSelectedTemplate(val);
                setError(null);
                const template = templateOptions.find(
                  (tpl) => tpl.value === val,
                );
                if (template) {
                  setOptionNames(
                    template.options?.length > 0
                      ? template.options.map((opt) => {
                          const [option, price] = opt.includes(":")
                            ? opt.split(":")
                            : [opt, ""];
                          return {
                            option: option || "",
                            price: price || "",
                          };
                        })
                      : [{ option: "", price: "" }],
                  );
                  setTemplateName(template.label);
                }
              }}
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
              id="add-tpl-note"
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

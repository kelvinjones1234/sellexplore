"use client";

import React, { useState, useEffect } from "react";
import { Loader2Icon, PlusIcon, XIcon } from "@/src/components/icons";
import FancySelect from "../add-product/components/FancySelect";
import { Product, ProductOption } from "../types";
import { useToast } from "@/src/context/ToastContext";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelTextarea from "@/src/components/FloatingLabelTextarea";
import { getOptionTemplatesAction } from "@/src/actions/addProduct.actions";
import {
  createProductOptionAction,
  updateProductOptionAction,
} from "@/src/actions/manageProduct.actions";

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
    const fetchTemplates = async () => {
      try {
        const result = await getOptionTemplatesAction();
        if (result.success && result.templates) {
          setTemplateOptions(result.templates);
        }
      } catch (err: unknown) {
        console.error("Failed to load option templates:", err);
        setError("Failed to load option templates.");
        showToast("Error", "Failed to load option templates.", "error");
      }
    };

    if (isOpen) {
      fetchTemplates();
      setOptionNames(
        initialOption?.options?.[0]?.options?.map((opt) => {
          const [option, price] = opt.includes(":")
            ? opt.split(":")
            : [opt, ""];
          return { option: option || "", price: price || "" };
        }) || [{ option: "", price: "" }],
      );
      setNote(initialOption?.options?.[0]?.note?.note || "");
      setSelectedTemplate(initialOption?.options?.[0]?.templateName || null);
      setSaveAsTemplate(initialOption?.options?.[0]?.asTemplate || false);
      setTemplateName("");
      setInputMode(
        initialOption?.options?.[0]?.templateName
          ? "template"
          : initialOption?.options?.[0]?.options?.length
            ? "manual"
            : null,
      );
      setView(
        initialOption?.options?.[0]?.templateName
          ? "template"
          : initialOption?.options?.[0]?.options?.length
            ? "existing"
            : "initial",
      );
      setError(null);
    }
  }, [isOpen, initialOption]);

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

      // Use string for cuid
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
              ? item.option
              : `${item.option}:${item.price}`;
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
          productId: productId,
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
          productId: productId,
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
        productId: productId,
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 text-[var(--color-text-secondary)] flex items-center justify-center z-50">
      <div className="bg-[var(--color-bg-surface)] rounded-3xl shadow-xl w-11/12 max-w-md max-h-[80vh] flex flex-col animate-in fade-in-0 zoom-in-95">
        <div className="flex-shrink-0 justify-between items-center p-6 border-b border-[var(--color-border-strong)]">
          <div className="flex justify-between items-center">
            <h2 className="text-md text-[var(--color-text-primary)]">
              Edit Product Option
            </h2>
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
              aria-label="Close modal"
            >
              <XIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
            </button>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {view === "initial" && (
            <div className="grid grid-cols-2 gap-4">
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
                className="flex flex-col items-center justify-center p-6 bg-[var(--color-bg-secondary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-xl transition"
              >
                <PlusIcon className="w-8 h-8 mb-2" />
                <span className="text-sm font-semibold">Existing Options</span>
                <span className="text-xs text-center mt-1">
                  Edit existing product options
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
                className="flex flex-col items-center justify-center p-6 bg-[var(--color-bg-secondary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-xl transition"
              >
                <svg
                  className="w-8 h-8 mb-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 17v-6h6v6m-6 0h6m4 0V6a2 2 0 00-2-2H7a2 2 0 00-2 2v11a2 2 0 002 2h10a2 2 0 002-2z"
                  />
                </svg>
                <span className="text-sm font-semibold">Use Template</span>
                <span className="text-xs text-center mt-1">
                  Select from saved option templates
                </span>
              </button>
            </div>
          )}

          {view === "existing" && (
            <div className="space-y-4">
              <label className="block text-sm font-medium text-[var(--color-text-primary)]">
                Option(s)
              </label>
              <div className="space-y-3">
                {optionNames.map((item, index) => (
                  <div key={index} className="flex gap-x-3">
                    <FloatingLabelInput
                      type="text"
                      name={`option-${index}`}
                      placeholder={`Option ${index + 1}`}
                      value={item.option}
                      onChange={(e) =>
                        handleOptionChange(index, "option", e.target.value)
                      }
                    />
                    <FloatingLabelInput
                      type="text"
                      name={`price-${index}`}
                      placeholder={`Price (Optional)`}
                      value={item.price}
                      onChange={(e) =>
                        handleOptionChange(index, "price", e.target.value)
                      }
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddField}
                className="bg-[var(--color-bg-secondary)] px-4 text-[var(--color-brand-primary)] py-2 rounded-lg text-sm font-semibold flex items-center gap-2 hover:text-[var(--color-brand-hover)]"
                aria-label="Add another option"
              >
                <PlusIcon className="w-4 h-4" />
                Add Another
              </button>

              <div className="flex items-center justify-between pt-4">
                <span className="text-sm font-medium text-[var(--color-text-primary)]">
                  Save as template
                </span>

                <button
                  onClick={() => setSaveAsTemplate(!saveAsTemplate)}
                  className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors ${
                    saveAsTemplate
                      ? "bg-[var(--color-brand-primary)]"
                      : "bg-[var(--color-border-default)] dark:bg-[var(--color-border-strong)]"
                  }`}
                  aria-label={`Toggle save as template: ${
                    saveAsTemplate ? "on" : "off"
                  }`}
                  role="switch"
                  aria-checked={saveAsTemplate}
                >
                  <span
                    className={`w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      saveAsTemplate
                        ? "translate-x-6 bg-[var(--color-on-brand)]"
                        : "translate-x-0 bg-[var(--color-bg-primary)] dark:bg-[var(--color-text-primary)]"
                    }`}
                  />
                </button>
              </div>

              {saveAsTemplate && (
                <FloatingLabelInput
                  type="text"
                  name="templateName"
                  placeholder="Template name"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                />
              )}

              <FloatingLabelTextarea
                name="note"
                placeholder="Option note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          )}

          {view === "template" && (
            <div className="space-y-4">
              <label className="block text-sm font-medium text-[var(--color-text-primary)]">
                Select a saved template
              </label>
              <FancySelect
                name="template"
                options={templateOptions}
                value={selectedTemplate ?? ""}
                onChange={handleTemplateChange}
                placeholder="Select a template"
                margin="mb-0"
              />
              {selectedTemplate && (
                <div className="mt-2 text-xs text-[var(--color-text-muted)]">
                  Options:{" "}
                  {templateOptions
                    .find((tpl) => tpl.value === selectedTemplate)
                    ?.options.map((opt) => {
                      const [name, price] = opt.includes(":")
                        ? opt.split(":")
                        : [opt, ""];
                      return price ? `${name} (NGN ${price})` : name;
                    })
                    .join(", ") || "None"}
                </div>
              )}
              <FloatingLabelTextarea
                name="note"
                placeholder="Option note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          )}
        </div>

        {view !== "initial" && (
          <div className="flex-shrink-0 p-6 pt-0 flex justify-end gap-4">
            <button
              onClick={() => setView("initial")}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] transition"
              aria-label="Go back"
            >
              Back
            </button>
            <button
              onClick={handleDone}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] transition disabled:opacity-50 flex items-center gap-2"
              aria-label="Save option"
            >
              {isSubmitting && <Loader2Icon className="w-4 h-4 animate-spin" />}
              {isSubmitting ? "Saving..." : "Done"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OptionModal;

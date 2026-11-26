// src/templates/canvasRegistry.ts
// Client-side async lazy loaders for builder canvas template bundles.
"use client";

import { DEFAULT_TEMPLATE_ID } from "./manifests";
import type { TemplateCanvasBundle } from "./template.types";

const CANVAS_LOADERS: Record<string, () => Promise<TemplateCanvasBundle>> = {
  "default-template": () =>
    import("./default-template/canvas").then((m) => m.defaultCanvasBundle),
};

/** Loads a template's builder canvas bundle dynamically by ID. */
export async function loadCanvasTemplate(
  templateId?: string | null,
): Promise<TemplateCanvasBundle> {
  const key =
    templateId && templateId in CANVAS_LOADERS
      ? templateId
      : DEFAULT_TEMPLATE_ID;
  return CANVAS_LOADERS[key]();
}

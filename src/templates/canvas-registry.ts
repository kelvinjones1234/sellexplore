// src/templates/canvas-registry.ts
// Async lazy loaders for v1 builder canvas template bundles.

import { DEFAULT_TEMPLATE_ID } from "./constants";
import type { TemplateCanvasBundle } from "./template.types";

const CANVAS_LOADERS: Record<string, () => Promise<TemplateCanvasBundle>> = {
  // __CANVAS_LOADERS__
};

/** Returns true if a v1 builder canvas loader is registered for `templateId`. */
export function isCanvasBundleRegistered(
  templateId?: string | null,
): boolean {
  return Boolean(templateId && templateId in CANVAS_LOADERS);
}

/** Loads a v1 template's builder canvas bundle dynamically by ID. */
export async function loadCanvasTemplate(
  templateId?: string | null,
): Promise<TemplateCanvasBundle | null> {
  const key =
    templateId && templateId in CANVAS_LOADERS
      ? templateId
      : DEFAULT_TEMPLATE_ID;
  const loader = CANVAS_LOADERS[key];
  return loader ? loader() : null;
}

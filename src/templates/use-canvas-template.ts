// src/templates/useCanvasTemplate.ts
// Client hook that lazy-loads and caches a template's canvas bundle by ID.
"use client";

import { useEffect, useState } from "react";
import { loadCanvasTemplate } from "./canvas-registry";
import { DEFAULT_TEMPLATE_ID } from "./manifests";
import type { TemplateCanvasBundle } from "./template.types";

const bundleCache = new Map<string, TemplateCanvasBundle>();

/** React hook that dynamically loads the builder canvas bundle for a template. */
export function useCanvasTemplate(templateId?: string | null): {
  canvasBundle: TemplateCanvasBundle | null;
  loading: boolean;
} {
  const targetId = templateId || DEFAULT_TEMPLATE_ID;
  const [bundle, setBundle] = useState<TemplateCanvasBundle | null>(
    () => bundleCache.get(targetId) ?? null,
  );

  useEffect(() => {
    let cancelled = false;
    if (bundleCache.get(targetId)) {
      return;
    }

    loadCanvasTemplate(targetId).then((loaded) => {
      if (cancelled || !loaded) return;
      bundleCache.set(loaded.id, loaded);
      bundleCache.set(targetId, loaded);
      setBundle(loaded);
    });

    return () => {
      cancelled = true;
    };
  }, [targetId]);

  const activeBundle =
    bundleCache.get(targetId) ??
    (bundle?.id === targetId ? bundle : null);

  return {
    canvasBundle: activeBundle,
    loading: !activeBundle,
  };
}

import type React from "react";

export type RuntimeListener = () => void;

export interface EffectiveNodeMetrics {
  id: string;
  label: string;
  kind: "heading" | "text" | "button" | "icon";
  defaultText?: string;
  supportsLink?: boolean;
  iconName?: string;
  defaultIconName?: string;
  iconSize?: number;
  iconPadding?: number;
  iconRotation?: number;
  iconOpacity?: number;
  iconPosition?: "left" | "right";
  formats: string[];
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  color: string;
  fontFamily: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: string;
  borderRadius?: string;
  rect: { x: number; y: number; width: number; height: number };
}

const formatCache = new Map<string, string[]>();
const metricsCache = new Map<string, EffectiveNodeMetrics>();
const formatListeners = new Set<RuntimeListener>();
const metricsListeners = new Set<RuntimeListener>();

function sameArray(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameMetrics(
  a: EffectiveNodeMetrics | undefined,
  b: EffectiveNodeMetrics,
): boolean {
  if (!a) return false;
  return (
    a.id === b.id &&
    a.label === b.label &&
    a.kind === b.kind &&
    a.defaultText === b.defaultText &&
    a.supportsLink === b.supportsLink &&
    a.iconName === b.iconName &&
    a.defaultIconName === b.defaultIconName &&
    a.iconSize === b.iconSize &&
    a.iconPadding === b.iconPadding &&
    a.iconRotation === b.iconRotation &&
    a.iconOpacity === b.iconOpacity &&
    a.iconPosition === b.iconPosition &&
    a.fontSize === b.fontSize &&
    a.lineHeight === b.lineHeight &&
    a.letterSpacing === b.letterSpacing &&
    a.color === b.color &&
    a.fontFamily === b.fontFamily &&
    a.backgroundColor === b.backgroundColor &&
    a.borderColor === b.borderColor &&
    a.borderWidth === b.borderWidth &&
    a.borderRadius === b.borderRadius &&
    a.rect.x === b.rect.x &&
    a.rect.y === b.rect.y &&
    a.rect.width === b.rect.width &&
    a.rect.height === b.rect.height &&
    sameArray(a.formats, b.formats)
  );
}

export function cssColorToHex(color: string | undefined, fallback = "#000000"): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed.match(/^#(.)(.)(.)$/) ?? [];
    if (r && g && b) return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const rgbMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, "0");
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`.toUpperCase();
  }
  return fallback;
}

export function setEffectiveFormats(id: string, formats: string[]): void {
  const prev = formatCache.get(id);
  if (prev && sameArray(prev, formats)) return;
  formatCache.set(id, formats);
  for (const l of formatListeners) l();
}

export function getEffectiveFormats(id: string): string[] {
  return formatCache.get(id) ?? [];
}

export function subscribeEffectiveFormats(listener: RuntimeListener): () => void {
  formatListeners.add(listener);
  return () => {
    formatListeners.delete(listener);
  };
}

export function setNodeRuntimeMetrics(
  id: string,
  metrics: EffectiveNodeMetrics,
): void {
  const prev = metricsCache.get(id);
  if (sameMetrics(prev, metrics)) return;
  metricsCache.set(id, metrics);
  for (const l of metricsListeners) l();
}

export function getNodeRuntimeMetrics(
  id: string,
): EffectiveNodeMetrics | undefined {
  return metricsCache.get(id);
}

export function subscribeNodeRuntime(listener: RuntimeListener): () => void {
  metricsListeners.add(listener);
  return () => {
    metricsListeners.delete(listener);
  };
}

export function deriveStyleFormats(
  style: React.CSSProperties | undefined,
  isHeading = false,
): string[] {
  const out: string[] = [];
  const fw = style?.fontWeight;
  if (fw != null) {
    const numeric = typeof fw === "number" ? fw : parseFloat(fw);
    if (fw === "bold" || (Number.isFinite(numeric) && numeric >= 600)) {
      out.push("bold");
    }
  } else if (isHeading) {
    out.push("bold");
  }
  if (style?.fontStyle === "italic") out.push("italic");
  if (
    typeof style?.textDecoration === "string" &&
    style.textDecoration.includes("underline")
  ) {
    out.push("underline");
  }
  return out;
}

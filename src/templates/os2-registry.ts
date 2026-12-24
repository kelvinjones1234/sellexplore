import type { TemplateOS2Bundle } from "./os2.types";

const OS2_THEME_LOADERS: Record<string, () => Promise<TemplateOS2Bundle>> = {
  "default-template": () =>
    import("./default-template").then((m) => m.default),
  "atelier-dawn": () =>
    import("./atelier-dawn").then((m) => m.default),
  "gents": () =>
    import("./gents").then((m) => m.default),
  "msales1": () =>
    import("./msales1").then((m) => m.default),
  // __OS2_THEME_LOADERS__
};

export function isOS2BundleRegistered(templateSlug?: string | null): boolean {
  return Boolean(
    templateSlug &&
      Object.prototype.hasOwnProperty.call(OS2_THEME_LOADERS, templateSlug),
  );
}

export async function loadOS2ThemeBundle(
  templateSlug?: string | null,
): Promise<TemplateOS2Bundle | null> {
  if (
    !templateSlug ||
    !Object.prototype.hasOwnProperty.call(OS2_THEME_LOADERS, templateSlug)
  ) {
    return null;
  }
  return OS2_THEME_LOADERS[templateSlug]();
}

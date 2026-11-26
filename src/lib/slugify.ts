import { slugify as baseSlugify, type SlugifyOptions } from "@/src/lib/slugs";

export function slugify(value: string, options?: SlugifyOptions): string {
  return baseSlugify(value, { fallback: "category", ...options });
}

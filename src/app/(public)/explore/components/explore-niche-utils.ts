/**
 * Pure formatting helpers shared between server and client explore directory views.
 */

export function getPrimaryNiche(niche: string): string | null {
  if (!niche) return null;
  const primary = niche.split(";")[0]?.trim();
  return primary || null;
}

export function formatNicheSlugTitle(slug?: string): string {
  if (!slug) return "Category";
  return (
    slug
      .split("-")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ") || "Category"
  );
}

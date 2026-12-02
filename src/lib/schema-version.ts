// src/lib/schema-version.ts
// Versioning for the storefront design schema (page layout + theme +
// navigation). Every saved StoreConfiguration / StorePage records the schema
// version its data conforms to. When the platform changes a template's shape
// (adds a section, renames a field, changes a default), bump
// CURRENT_SCHEMA_VERSION and add a migration step below so existing stores are
// upgraded on read instead of rendering broken sections.

export const CURRENT_SCHEMA_VERSION = 1;
export const OS2_SCHEMA_VERSION = 2;

// Any store that predates schema versioning is treated as v1 (its shape is
// what v1 was built to render).
export const LEGACY_SCHEMA_VERSION = 1;

type Layout = Record<string, unknown>;
type GlobalTemplate = Record<string, unknown>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

function withVersion<T>(value: T, _version: number): T {
  return value;
}

// ─── Layout migrations ───────────────────────────────────────────────────────
// Each step upgrades one version to the next (e.g. v1 → v2). Steps are
// applied in order until the layout reaches CURRENT_SCHEMA_VERSION. Keep every
// step idempotent so it is safe even if a layout is already newer.

function migrateLayoutFrom1(_layout: Layout): Layout {
  // v2+ would land here. There is nothing to migrate yet.
  return _layout;
}

function applyLayoutMigrationStep(layout: Layout, from: number): Layout {
  switch (from) {
    case 1:
      return migrateLayoutFrom1(layout);
    default:
      return layout;
  }
}

// ─── Global template migrations ─────────────────────────────────────────────
function migrateGlobalTemplateFrom1(
  globalTemplate: GlobalTemplate,
): GlobalTemplate {
  return globalTemplate;
}

function applyGlobalTemplateMigrationStep(
  globalTemplate: GlobalTemplate,
  from: number,
): GlobalTemplate {
  switch (from) {
    case 1:
      return migrateGlobalTemplateFrom1(globalTemplate);
    default:
      return globalTemplate;
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────
/**
 * Upgrade a stored layout from its recorded schema version to the current
 * version. Unknown/older versions are migrated step-by-step; null/undefined
 * layouts are returned untouched.
 */
export function migrateLayout(
  layout: unknown,
  storedVersion: number | null | undefined,
): unknown {
  if (!isPlainObject(layout)) return layout;
  const from = storedVersion ?? LEGACY_SCHEMA_VERSION;

  let current = withVersion(layout, from);
  for (let version = from; version < CURRENT_SCHEMA_VERSION; version++) {
    current = applyLayoutMigrationStep(current, version);
  }
  return current;
}

/**
 * Upgrade a stored global template from its recorded schema version to the
 * current version. Global template values that are not plain objects pass
 * through unchanged.
 */
export function migrateGlobalTemplate(
  globalTemplate: unknown,
  storedVersion: number | null | undefined,
): unknown {
  if (!isPlainObject(globalTemplate)) return globalTemplate;
  const from = storedVersion ?? LEGACY_SCHEMA_VERSION;

  let current = withVersion(globalTemplate, from);
  for (let version = from; version < CURRENT_SCHEMA_VERSION; version++) {
    current = applyGlobalTemplateMigrationStep(current, version);
  }
  return current;
}

/**
 * Upgrade a stored navigation array from its recorded schema version to the
 * current version. Navigation is an array of { label, href } and has no
 * migrations yet; it passes through unchanged.
 */
export function migrateNavigation<T>(
  navigation: T,
  _storedVersion: number | null | undefined,
): T {
  return navigation;
}
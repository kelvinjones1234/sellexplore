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

type GlobalTemplate = Record<string, unknown>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

function withVersion<T>(value: T, _version: number): T {
  return value;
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
// Client- and Edge-safe role definitions and RBAC helpers.
// Must remain free of Node.js or Prisma runtime imports.

export const ALL_USER_ROLES = [
  "USER",
  "SELLER",
  "MODERATOR",
  "SUPER_ADMIN",
] as const;

export type UserRole = (typeof ALL_USER_ROLES)[number];

export const ADMIN_ROLES = ["SUPER_ADMIN", "MODERATOR"] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export function isUserRole(role: unknown): role is UserRole {
  return (
    typeof role === "string" &&
    (ALL_USER_ROLES as readonly string[]).includes(role)
  );
}

export function isAdminRole(role: unknown): role is AdminRole {
  return (
    typeof role === "string" &&
    (ADMIN_ROLES as readonly string[]).includes(role)
  );
}

export function hasAllowedAdminRole(
  role: unknown,
  allowedRoles: readonly AdminRole[] = ADMIN_ROLES,
): role is AdminRole {
  return (
    typeof role === "string" &&
    (allowedRoles as readonly string[]).includes(role)
  );
}

// Canonical entry point for auth options and server session utilities.
export { authOptions } from "./auth/options";
export {
  ALL_USER_ROLES,
  ADMIN_ROLES,
  isUserRole,
  isAdminRole,
  hasAllowedAdminRole,
  type UserRole,
  type AdminRole,
} from "./auth/roles";
export {
  AuthError,
  isAuthError,
  hasSessionCookie,
  getServerAuthSession,
  isUserEmailVerified,
  issueServerSessionCookieForUser,
  requireSessionOrRedirect,
  getAuthUserId,
  getAuthStoreId,
  requireAuthUserId,
  requireAuthUser,
  requireAuthStore,
  requireSuperAdmin,
  type AuthErrorCode,
} from "./auth/session";
export {
  requireAdmin,
  requireAdminPage,
  handleAdminApiError,
  type AdminActor,
} from "./admin/auth";

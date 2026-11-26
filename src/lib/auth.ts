// Canonical entry point for auth options and server session utilities.
export { authOptions } from "./auth/options";
export {
  AuthError,
  isAuthError,
  hasSessionCookie,
  getServerAuthSession,
  requireSessionOrRedirect,
  getAuthUserId,
  getAuthStoreId,
  requireAuthUserId,
  requireAuthUser,
  requireAuthStore,
  requireSuperAdmin,
  type AuthErrorCode,
} from "./auth/session";

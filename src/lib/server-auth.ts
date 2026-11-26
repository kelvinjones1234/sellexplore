// Backwards-compatible server-only auth facade.
export {
  AuthError,
  isAuthError,
  getAuthStoreId,
  getAuthUserId,
  requireAuthUserId,
  getServerAuthSession,
} from "./auth";

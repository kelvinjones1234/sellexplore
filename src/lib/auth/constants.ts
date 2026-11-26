// Client-safe authentication constants (zero secrets or environment access).

export const TOKEN_REVALIDATE_MS = 5 * 60 * 1000; // 5 minutes
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72; // bcrypt truncates beyond 72 bytes

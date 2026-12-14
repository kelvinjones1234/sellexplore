import { NextAuthOptions, Session } from "next-auth";
import { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { prisma } from "@/src/lib/prisma";
import { getUserAuthSnapshot } from "./cache";
import {
  getAuthSecret,
  RATE_LIMITS,
  SESSION_MAX_AGE_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
  TOKEN_REVALIDATE_MS,
} from "./config";
import {
  passwordFingerprint,
  verifyPassword,
} from "./password";
import {
  getClientIp,
  peekRateLimit,
  recordRateLimitAttempt,
  resetRateLimit,
} from "./rate-limit";
import { isAdminRole } from "./roles";
import { safeCompareSecret, verifyPasswordRotationToken } from "./tokens";
import { normalizeEmail } from "./validation";

function buildRevokedToken(): JWT {
  return {
    id: "",
    email: "",
    name: null,
    role: "SELLER",
    emailVerified: false,
    hasStore: false,
    storeId: null,
    storeSlug: null,
    pwdFp: undefined,
    refreshedAt: Date.now(),
    revoked: true,
  };
}

export const authOptions: NextAuthOptions = {
  secret: getAuthSecret(),
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
  },
  jwt: {
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  useSecureCookies: process.env.NODE_ENV === "production",
  pages: {
    signIn: "/signin",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const email = normalizeEmail(credentials?.email);
        const password = credentials?.password;
        if (!email || !password || password.length > 128) {
          return null;
        }

        const clientIp = getClientIp(req?.headers);
        const loginLimitKey = `${clientIp}:${email}`;

        const emailRate = peekRateLimit(
          "auth:login:email",
          loginLimitKey,
          RATE_LIMITS.credentialsEmail.max,
          RATE_LIMITS.credentialsEmail.windowMs,
        );
        if (!emailRate.allowed) {
          return null;
        }

        let user;
        try {
          user = await prisma.user.findUnique({
            where: { email },
            select: {
              id: true,
              email: true,
              name: true,
              password: true,
              role: true,
              emailVerifiedAt: true,
              store: {
                select: {
                  id: true,
                  slug: true,
                  setupProgress: {
                    select: { email_verified: true },
                  },
                },
              },
            },
          });
        } catch (error) {
          console.error(
            "[auth] database error during credentials sign-in:",
            error instanceof Error ? error.message : "unknown",
          );
          throw error;
        }

        const isValid = await verifyPassword(password, user?.password);

        if (!user || !isValid) {
          recordRateLimitAttempt(
            "auth:login:email",
            loginLimitKey,
            RATE_LIMITS.credentialsEmail.windowMs,
          );
          return null;
        }

        resetRateLimit("auth:login:email", loginLimitKey);

        if (isAdminRole(user.role)) {
          try {
            await logAdminAction({
              actorId: user.id,
              action: ADMIN_AUDIT_ACTIONS.ADMIN_SIGN_IN,
              targetType: ADMIN_AUDIT_TARGETS.AUTH,
              targetId: user.id,
              metadata: {
                email: user.email,
                role: user.role,
              },
              headers: req?.headers,
            });
          } catch (auditError) {
            console.error(
              "[auth] failed to write ADMIN_SIGN_IN audit log:",
              auditError instanceof Error ? auditError.message : "unknown",
            );
          }
        }

        const store = user.store ?? null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          emailVerified: Boolean(
            user.emailVerifiedAt || store?.setupProgress?.email_verified,
          ),
          hasStore: Boolean(store),
          storeId: store?.id ?? null,
          storeSlug: store?.slug ?? null,
          pwdFp: passwordFingerprint(user.password),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name ?? null;
        token.role = user.role;
        token.emailVerified = Boolean(user.emailVerified);
        token.hasStore = Boolean(user.hasStore);
        token.storeId = user.storeId ?? null;
        token.storeSlug = user.storeSlug ?? null;
        token.pwdFp = user.pwdFp;
        token.refreshedAt = Date.now();
        token.revoked = false;
        return token;
      }

      if (token.revoked || !token.id) {
        return buildRevokedToken();
      }

      const needsRevalidation =
        trigger === "update" ||
        !token.refreshedAt ||
        Date.now() - token.refreshedAt >= TOKEN_REVALIDATE_MS ||
        token.storeId === undefined ||
        token.emailVerified === undefined;

      if (!needsRevalidation) {
        return token;
      }

      let dbUser: Awaited<ReturnType<typeof getUserAuthSnapshot>>;
      try {
        dbUser = await getUserAuthSnapshot(token.id, {
          bypassCache: trigger === "update",
        });
      } catch (error) {
        if (trigger === "update") {
          console.warn(
            "[auth] transient DB error during JWT update; keeping current token",
            error instanceof Error ? error.message : "unknown",
          );
          return token;
        }
        const graceElapsed = Date.now() - (token.refreshedAt ?? 0);
        if (token.id && graceElapsed <= TOKEN_REVALIDATE_MS * 2) {
          console.warn(
            "[auth] transient DB error during JWT revalidation; keeping current token within grace window",
          );
          return token;
        }
        return buildRevokedToken();
      }

      if (!dbUser) {
        return buildRevokedToken();
      }

      const currentFp = dbUser.pwdFp;
      const matchesSnapshotFp =
        safeCompareSecret(dbUser.pwdFp, token.pwdFp) ||
        safeCompareSecret(dbUser.legacyPwdFp, token.pwdFp);

      if (token.pwdFp && !matchesSnapshotFp) {
        const rotationToken =
          trigger === "update" &&
          typeof (session as { passwordRotationToken?: unknown } | undefined)
            ?.passwordRotationToken === "string"
            ? (session as { passwordRotationToken: string })
                .passwordRotationToken
            : null;

        if (
          rotationToken &&
          verifyPasswordRotationToken(
            rotationToken,
            dbUser.id,
            token.pwdFp,
            currentFp,
          )
        ) {
          token.pwdFp = currentFp;
        } else {
          return buildRevokedToken();
        }
      } else if (!token.pwdFp || token.pwdFp !== currentFp) {
        token.pwdFp = currentFp;
      }

      token.name = dbUser.name;
      token.email = dbUser.email;
      token.role = dbUser.role;
      token.emailVerified = Boolean(dbUser.emailVerified);
      token.storeId = dbUser.store?.id ?? null;
      token.storeSlug = dbUser.store?.slug ?? null;
      token.hasStore = Boolean(dbUser.store);
      token.refreshedAt = Date.now();
      token.revoked = false;

      return token;
    },
    async session({ session, token }) {
      if (token.revoked || !token.id) {
        // Returning an empty object makes NextAuth v4 getServerSession() return
        // null and useSession() resolve to status: "unauthenticated".
        return {} as unknown as Session;
      }

      session.user.id = token.id;
      session.user.name = token.name ?? session.user?.name ?? null;
      session.user.email = token.email;
      session.user.role = token.role;
      session.user.emailVerified = Boolean(token.emailVerified);
      session.user.hasStore = Boolean(token.hasStore);
      session.user.storeId = token.storeId ?? null;
      session.user.storeSlug = token.storeSlug ?? null;

      return session;
    },
  },
};

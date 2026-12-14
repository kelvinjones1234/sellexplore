import type { DefaultSession } from "next-auth";
import "next-auth/jwt";
import type { UserRole } from "@/src/lib/auth/roles";

declare module "next-auth" {
  interface User {
    id: string;
    email: string;
    name?: string | null;
    role: UserRole;
    emailVerified?: boolean;
    hasStore: boolean;
    storeId: string | null;
    storeSlug: string | null;
    pwdFp?: string;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: UserRole;
      emailVerified?: boolean;
      hasStore: boolean;
      storeId: string | null;
      storeSlug: string | null;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    email: string;
    name?: string | null;
    role: UserRole;
    emailVerified?: boolean;
    hasStore: boolean;
    storeId: string | null;
    storeSlug: string | null;
    pwdFp?: string;
    refreshedAt?: number;
    revoked?: boolean;
  }
}

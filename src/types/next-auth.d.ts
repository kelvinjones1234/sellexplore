import NextAuth, { DefaultSession } from "next-auth";
import { JWT } from "next-auth/jwt";

declare module "next-auth" {
  // Extends the User object returned by the database/authorize
  interface User {
    id: string;
    email: string;
    role: "SUPER_ADMIN" | "SELLER";
  }

  // Extends the Session object used in components/client-side
  interface Session {
    user: {
      id: string;
      email: string;
      role: "SUPER_ADMIN" | "SELLER";
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  // Extends the JWT token stored in cookies
  interface JWT {
    id: string;
    email: string;
    role: "SUPER_ADMIN" | "SELLER";
  }
}
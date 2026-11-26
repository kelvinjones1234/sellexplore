// src/lib/db.ts
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg"; 

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function isLocalDatabaseUrl(urlString?: string): boolean {
  if (!urlString) return false;
  try {
    const { hostname } = new URL(urlString);
    return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(hostname);
  } catch {
    return false;
  }
}

const isLocalhost = isLocalDatabaseUrl(process.env.DATABASE_URL);

const prisma =
  globalForPrisma.prisma ??
  (() => {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: process.env.NODE_ENV === "production" ? 5 : 10,
      connectionTimeoutMillis: 10_000,
      ...(isLocalhost
        ? {}
        : {
            ssl: {
              rejectUnauthorized: false,
            },
          }),
    });

    const adapter = new PrismaPg(pool);
    return new PrismaClient({ adapter });
  })();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { prisma };
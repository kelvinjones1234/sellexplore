import "dotenv/config";
import type { ConnectionOptions } from "tls";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "@prisma/client";

const ALLOWED_ROLES: readonly Role[] = [
  "USER",
  "SELLER",
  "MODERATOR",
  "SUPER_ADMIN",
];

interface CliArgs {
  email?: string;
  role: Role;
  reason?: string;
  dryRun: boolean;
  help: boolean;
}

function printUsage(): void {
  console.log(`
SellExplore Safe Admin Promotion Script

Usage:
  npm run admin:promote -- --email <user-email> [--role SUPER_ADMIN|MODERATOR|SELLER|USER] [--reason "..."] [--dry-run]

Options:
  --email     Existing user's email address (required)
  --role      Target role (default: SUPER_ADMIN)
  --reason    Optional audit reason recorded in admin_audit_logs
  --dry-run   Inspect the target user and planned change without mutating the database
  --help      Show this help text

Security:
  This script ONLY updates existing users. It never creates accounts or sets passwords.
`);
}

function parseArgs(argv: string[]): CliArgs {
  const result: CliArgs = {
    role: "SUPER_ADMIN",
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      result.help = true;
      continue;
    }
    if (arg === "--dry-run") {
      result.dryRun = true;
      continue;
    }
    if (arg === "--email") {
      result.email = argv[++i];
      continue;
    }
    if (arg.startsWith("--email=")) {
      result.email = arg.slice("--email=".length);
      continue;
    }
    if (arg === "--role") {
      const value = argv[++i]?.toUpperCase();
      if (!value || !ALLOWED_ROLES.includes(value as Role)) {
        throw new Error(
          `Invalid --role "${value ?? ""}". Expected one of: ${ALLOWED_ROLES.join(", ")}`,
        );
      }
      result.role = value as Role;
      continue;
    }
    if (arg.startsWith("--role=")) {
      const value = arg.slice("--role=".length).toUpperCase();
      if (!value || !ALLOWED_ROLES.includes(value as Role)) {
        throw new Error(
          `Invalid --role "${value}". Expected one of: ${ALLOWED_ROLES.join(", ")}`,
        );
      }
      result.role = value as Role;
      continue;
    }
    if (arg === "--reason") {
      result.reason = argv[++i];
      continue;
    }
    if (arg.startsWith("--reason=")) {
      result.reason = arg.slice("--reason=".length);
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return result;
}

function isLocalDatabaseUrl(urlString?: string): boolean {
  if (!urlString) return false;
  try {
    const { hostname } = new URL(urlString);
    return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(hostname);
  } catch {
    return false;
  }
}

function resolveSslConfig(isLocalhost: boolean): false | ConnectionOptions {
  if (isLocalhost) return false;

  const caCert = process.env.DATABASE_CA_CERT;
  if (caCert && caCert.trim().length > 0) {
    return {
      ca: caCert.replace(/\\n/g, "\n"),
      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
    };
  }

  if (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true") {
    return { rejectUnauthorized: true };
  }

  return { rejectUnauthorized: false };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const normalizedEmail = args.email?.trim().toLowerCase();
  if (!normalizedEmail) {
    printUsage();
    throw new Error("Missing required --email argument.");
  }

  const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DIRECT_URL or DATABASE_URL must be configured.");
  }

  const ssl = resolveSslConfig(isLocalDatabaseUrl(connectionString));
  const pool = new Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 10_000,
    ...(ssl ? { ssl } : {}),
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!user) {
      throw new Error(
        `No existing user found for email "${normalizedEmail}". Register the user first before promoting.`,
      );
    }

    if (user.role === args.role) {
      console.log(
        `No-op: ${user.email} (${user.id}) already holds role ${user.role}.`,
      );
      return;
    }

    if (args.dryRun) {
      console.log(
        `[dry-run] Would update ${user.email} (${user.id}) role: ${user.role} -> ${args.role}`,
      );
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { role: args.role },
        select: { id: true, email: true, name: true, role: true },
      });

      const auditLog = await tx.adminAuditLog.create({
        data: {
          actorId: user.id,
          action: "ROLE_UPDATED",
          targetType: "USER",
          targetId: user.id,
          metadata: {
            before: { role: user.role },
            after: { role: updated.role },
            targetEmail: updated.email,
            source: "cli:promote-admin",
            reason: args.reason?.trim() || null,
          },
          ipAddress: null,
          userAgent: "cli/promote-admin",
        },
        select: { id: true, createdAt: true },
      });

      return { updated, auditLog };
    });

    console.log(
      `Updated ${result.updated.email} (${result.updated.id}) role: ${user.role} -> ${result.updated.role}`,
    );
    console.log(
      `Audit log recorded: ${result.auditLog.id} at ${result.auditLog.createdAt.toISOString()}`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(
    "[promote-admin] Error:",
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});

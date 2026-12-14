// Short-lived bounded in-memory cache of user auth snapshots to prevent
// redundant Postgres lookups across concurrent RSC / Server Action calls.

import { prisma } from "@/src/lib/prisma";
import { AUTH_SNAPSHOT_CACHE_TTL_MS } from "./config";
import { legacyPasswordFingerprint, passwordFingerprint } from "./password";
import type { UserRole } from "./roles";

export type UserAuthSnapshot = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  emailVerified: boolean;
  pwdFp: string;
  legacyPwdFp: string;
  store: { id: string; slug: string | null } | null;
} | null;

interface CacheEntry {
  snapshot: UserAuthSnapshot;
  fetchedAt: number;
}

const MAX_CACHE_ENTRIES = 2_000;

const globalCacheState = globalThis as typeof globalThis & {
  __riffcommerceAuthSnapshotCache?: Map<string, CacheEntry>;
};

const snapshotCache: Map<string, CacheEntry> =
  globalCacheState.__riffcommerceAuthSnapshotCache ??
  (globalCacheState.__riffcommerceAuthSnapshotCache = new Map<
    string,
    CacheEntry
  >());

function pruneCache(now: number): void {
  if (snapshotCache.size < MAX_CACHE_ENTRIES) return;

  for (const [k, entry] of snapshotCache) {
    if (now - entry.fetchedAt >= AUTH_SNAPSHOT_CACHE_TTL_MS) {
      snapshotCache.delete(k);
    }
  }

  if (snapshotCache.size >= MAX_CACHE_ENTRIES) {
    const excess = snapshotCache.size - MAX_CACHE_ENTRIES + 1;
    let removed = 0;
    for (const k of snapshotCache.keys()) {
      snapshotCache.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export async function getUserAuthSnapshot(
  userId: string,
  options?: { bypassCache?: boolean },
): Promise<UserAuthSnapshot> {
  const now = Date.now();
  if (!options?.bypassCache) {
    const cached = snapshotCache.get(userId);
    if (cached && now - cached.fetchedAt < AUTH_SNAPSHOT_CACHE_TTL_MS) {
      return cached.snapshot;
    }
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      password: true,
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

  // Never keep raw bcrypt password hashes in the in-memory cache; store only
  // the HMAC-derived fingerprints used for JWT rotation verification.
  const snapshot: UserAuthSnapshot = dbUser
    ? {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role,
        emailVerified: Boolean(
          dbUser.emailVerifiedAt || dbUser.store?.setupProgress?.email_verified,
        ),
        pwdFp: passwordFingerprint(dbUser.password),
        legacyPwdFp: legacyPasswordFingerprint(dbUser.password),
        store: dbUser.store
          ? { id: dbUser.store.id, slug: dbUser.store.slug }
          : null,
      }
    : null;

  pruneCache(now);
  snapshotCache.set(userId, { snapshot, fetchedAt: now });
  return snapshot;
}

export function invalidateUserAuthCache(userId: string): void {
  snapshotCache.delete(userId);
}

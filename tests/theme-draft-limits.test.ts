import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DRAFT_THEME_LIMITS_BY_PLAN,
  PAID_PLAN_CATALOG,
  PLAN_FEATURE_COMPARISON,
  getDraftThemeLimitForPlan,
} from "@/src/lib/payments/plans";
import {
  checkDraftThemeCreationAllowed,
  evaluateStoreDraftQuota,
  formatDraftThemeUsageLabel,
  hasActiveProTemplatePlan,
  resolveEffectiveStorePlan,
} from "@/src/lib/template-access-shared";
import {
  runDraftThemeCreationInTx,
  type DraftThemeCreationTxClient,
} from "@/src/lib/template-access";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";

describe("Subscription plan draft theme limits", () => {
  it("maps exact draft limits to FREE (0), GROW (2), and PRO (6)", () => {
    assert.deepEqual(DRAFT_THEME_LIMITS_BY_PLAN, {
      FREE: 0,
      GROW: 2,
      PRO: 6,
    });
    assert.equal(getDraftThemeLimitForPlan("FREE"), 0);
    assert.equal(getDraftThemeLimitForPlan("GROW"), 2);
    assert.equal(getDraftThemeLimitForPlan("PRO"), 6);
  });

  it("keeps PAID_PLAN_CATALOG and PLAN_FEATURE_COMPARISON consistent with limits", () => {
    assert.ok(
      PAID_PLAN_CATALOG.GROW.features.includes("Up to 2 draft themes"),
    );
    assert.ok(
      PAID_PLAN_CATALOG.PRO.features.includes("Up to 6 draft themes"),
    );

    const draftRow = PLAN_FEATURE_COMPARISON.find(
      (row) => row.label === "Draft themes",
    );
    assert.deepEqual(draftRow, {
      label: "Draft themes",
      grow: "Up to 2",
      pro: "Up to 6",
    });
  });

  it("formats exact draft usage labels", () => {
    assert.equal(formatDraftThemeUsageLabel(0, 0), "0 / 0 Draft Themes Used");
    assert.equal(formatDraftThemeUsageLabel(0, 2), "0 / 2 Draft Themes Used");
    assert.equal(formatDraftThemeUsageLabel(2, 2), "2 / 2 Draft Themes Used");
    assert.equal(formatDraftThemeUsageLabel(4, 6), "4 / 6 Draft Themes Used");
  });
});

describe("Effective subscription resolution", () => {
  const nowMs = Date.UTC(2026, 11, 21, 12, 0, 0);
  const futureDate = new Date(nowMs + 30 * 86_400_000).toISOString();
  const soonDate = new Date(nowMs + 2 * 86_400_000).toISOString();
  const pastDate = new Date(nowMs - 86_400_000).toISOString();

  it("grants paid tier only for active, expiring-soon, and manual-override plans", () => {
    assert.equal(
      resolveEffectiveStorePlan({
        plan: "GROW",
        planStatus: "ACTIVE",
        planExpiresAt: futureDate,
        nowMs,
      }),
      "GROW",
    );
    assert.equal(
      resolveEffectiveStorePlan({
        plan: "GROW",
        planStatus: "ACTIVE",
        planExpiresAt: soonDate,
        nowMs,
      }),
      "GROW",
    );
    assert.equal(
      resolveEffectiveStorePlan({
        plan: "PRO",
        planStatus: "ACTIVE",
        planExpiresAt: futureDate,
        nowMs,
      }),
      "PRO",
    );
    assert.equal(
      resolveEffectiveStorePlan({
        plan: "PRO",
        planStatus: "MANUAL_OVERRIDE",
        planExpiresAt: null,
        nowMs,
      }),
      "PRO",
    );
    assert.equal(
      hasActiveProTemplatePlan({
        plan: "GROW",
        planStatus: "MANUAL_OVERRIDE",
        planExpiresAt: null,
        nowMs,
      }),
      true,
    );
  });

  it("downgrades expired, canceled, past-due, and FREE plans to effective FREE (0 drafts)", () => {
    for (const snapshot of [
      { plan: "FREE" as const, planStatus: "ACTIVE", planExpiresAt: null, nowMs },
      { plan: "GROW" as const, planStatus: "ACTIVE", planExpiresAt: pastDate, nowMs },
      { plan: "PRO" as const, planStatus: "ACTIVE", planExpiresAt: pastDate, nowMs },
      { plan: "GROW" as const, planStatus: "CANCELED", planExpiresAt: futureDate, nowMs },
      { plan: "PRO" as const, planStatus: "PAST_DUE", planExpiresAt: futureDate, nowMs },
    ]) {
      assert.equal(resolveEffectiveStorePlan(snapshot), "FREE");
      assert.equal(hasActiveProTemplatePlan(snapshot), false);
      const quota = evaluateStoreDraftQuota(snapshot, 0);
      assert.equal(quota.maxDrafts, 0);
      assert.equal(quota.canCreateDraft, false);
    }
  });
});

describe("Draft quota enforcement across tiers and downgrades", () => {
  const nowMs = Date.UTC(2026, 11, 21, 12, 0, 0);
  const futureDate = new Date(nowMs + 30 * 86_400_000).toISOString();

  it("blocks Free users at 0/0 with PAID_PLAN_REQUIRED_FOR_DRAFTS", () => {
    const check = checkDraftThemeCreationAllowed(
      { plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null, nowMs },
      0,
    );
    assert.equal(check.allowed, false);
    assert.equal(check.code, "PAID_PLAN_REQUIRED_FOR_DRAFTS");
    assert.equal(check.requiresUpgrade, true);
    assert.equal(check.upgradeUrl, "/dashboard/subscription");
    assert.equal(check.quota.maxDrafts, 0);
    assert.equal(check.quota.canUpgradeForMoreDrafts, true);
    assert.equal(check.quota.recommendedUpgradePlan, "GROW");
    assert.match(check.reason ?? "", /exclusively on paid plans/i);
  });

  it("allows Grow users 0..1 drafts and blocks at 2/2 with upgrade prompt to Pro", () => {
    const store = {
      plan: "GROW" as const,
      planStatus: "ACTIVE",
      planExpiresAt: futureDate,
      nowMs,
    };

    for (const count of [0, 1]) {
      const check = checkDraftThemeCreationAllowed(store, count);
      assert.equal(check.allowed, true);
      assert.equal(check.quota.maxDrafts, 2);
      assert.equal(check.quota.remainingDrafts, 2 - count);
      assert.equal(check.quota.isAtLimit, false);
      assert.equal(check.quota.isOverLimit, false);
    }

    const blocked = checkDraftThemeCreationAllowed(store, 2);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.code, "DRAFT_LIMIT_REACHED");
    assert.equal(blocked.requiresUpgrade, true);
    assert.equal(blocked.upgradeUrl, "/dashboard/subscription");
    assert.equal(blocked.quota.remainingDrafts, 0);
    assert.equal(blocked.quota.isAtLimit, true);
    assert.equal(blocked.quota.isOverLimit, false);
    assert.equal(blocked.quota.canUpgradeForMoreDrafts, true);
    assert.equal(blocked.quota.recommendedUpgradePlan, "PRO");
    assert.match(blocked.reason ?? "", /Pro/i);
  });

  it("allows Pro users 0..5 drafts and blocks at 6/6 without upgrade prompt", () => {
    const store = {
      plan: "PRO" as const,
      planStatus: "ACTIVE",
      planExpiresAt: futureDate,
      nowMs,
    };

    for (const count of [0, 1, 2, 3, 4, 5]) {
      const check = checkDraftThemeCreationAllowed(store, count);
      assert.equal(check.allowed, true);
      assert.equal(check.quota.maxDrafts, 6);
      assert.equal(check.quota.remainingDrafts, 6 - count);
    }

    const blocked = checkDraftThemeCreationAllowed(store, 6);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.code, "DRAFT_LIMIT_REACHED");
    assert.equal(blocked.requiresUpgrade, false);
    assert.equal(blocked.quota.isAtLimit, true);
    assert.equal(blocked.quota.isOverLimit, false);
    assert.equal(blocked.quota.canUpgradeForMoreDrafts, false);
    assert.equal(blocked.quota.recommendedUpgradePlan, null);
    assert.match(blocked.reason ?? "", /Delete an unused draft/i);
  });

  it("handles Pro -> Grow downgrade preserving drafts until count falls below 2", () => {
    const downgradedGrow = {
      plan: "GROW" as const,
      planStatus: "ACTIVE",
      planExpiresAt: futureDate,
      nowMs,
    };

    for (const count of [4, 3]) {
      const check = checkDraftThemeCreationAllowed(downgradedGrow, count);
      assert.equal(check.allowed, false);
      assert.equal(check.code, "DRAFT_LIMIT_REACHED");
      assert.equal(check.requiresUpgrade, true);
      assert.equal(check.quota.isOverLimit, true);
      assert.equal(check.quota.isAtLimit, true);
      assert.equal(check.quota.remainingDrafts, 0);
      assert.match(check.reason ?? "", /exceeds your Grow plan limit of 2/i);
    }

    const atLimit = checkDraftThemeCreationAllowed(downgradedGrow, 2);
    assert.equal(atLimit.allowed, false);
    assert.equal(atLimit.quota.isOverLimit, false);
    assert.equal(atLimit.quota.isAtLimit, true);

    const belowLimit = checkDraftThemeCreationAllowed(downgradedGrow, 1);
    assert.equal(belowLimit.allowed, true);
    assert.equal(belowLimit.quota.remainingDrafts, 1);
  });

  it("handles Grow -> Free downgrade blocking new drafts at 2, 1, and 0", () => {
    const downgradedFree = {
      plan: "FREE" as const,
      planStatus: "CANCELED",
      planExpiresAt: null,
      nowMs,
    };

    for (const count of [2, 1]) {
      const check = checkDraftThemeCreationAllowed(downgradedFree, count);
      assert.equal(check.allowed, false);
      assert.equal(check.code, "PAID_PLAN_REQUIRED_FOR_DRAFTS");
      assert.equal(check.requiresUpgrade, true);
      assert.equal(check.quota.isOverLimit, true);
      assert.equal(check.quota.isAtLimit, true);
    }

    const zero = checkDraftThemeCreationAllowed(downgradedFree, 0);
    assert.equal(zero.allowed, false);
    assert.equal(zero.code, "PAID_PLAN_REQUIRED_FOR_DRAFTS");
    assert.equal(zero.quota.isOverLimit, false);
    assert.equal(zero.quota.isAtLimit, true);
  });
});

describe("Concurrent draft creation serialization", () => {
  it("prevents two concurrent requests from exceeding Grow limit (2)", async () => {
    const storeId = "store-grow-concurrent";
    const storeRecords = new Map<
      string,
      { plan: StorePlanValue; planStatus: string; planExpiresAt: Date | null }
    >([
      [
        storeId,
        {
          plan: "GROW",
          planStatus: "ACTIVE",
          planExpiresAt: new Date(Date.now() + 30 * 86_400_000),
        },
      ],
    ]);

    const drafts = new Set<string>(["existing-draft-1"]);
    const lockQueues = new Map<string, Promise<void>>();

    const db = {
      async runInTransaction<T>(
        fn: (tx: DraftThemeCreationTxClient) => Promise<T>,
      ): Promise<T> {
        let releaseLock!: () => void;
        const tx: DraftThemeCreationTxClient = {
          async acquireDraftLock(id: string) {
            const prev = lockQueues.get(id) ?? Promise.resolve();
            const next = new Promise<void>((resolve) => {
              releaseLock = resolve;
            });
            lockQueues.set(id, prev.then(() => next));
            await prev;
          },
          store: {
            async findUnique({ where }) {
              return storeRecords.get(where.id) ?? null;
            },
          },
          storeTheme: {
            async count({ where }) {
              return where.storeId === storeId && where.status === "DRAFT"
                ? drafts.size
                : 0;
            },
          },
        };

        try {
          return await fn(tx);
        } finally {
          releaseLock?.();
        }
      },
    };

    const [first, second] = await Promise.all([
      runDraftThemeCreationInTx(db, storeId, async () => {
        // Yield to simulate DB insert latency while holding the lock.
        await new Promise((resolve) => setTimeout(resolve, 15));
        const id = `draft-${drafts.size + 1}`;
        drafts.add(id);
        return id;
      }),
      runDraftThemeCreationInTx(db, storeId, async () => {
        await new Promise((resolve) => setTimeout(resolve, 15));
        const id = `draft-${drafts.size + 1}`;
        drafts.add(id);
        return id;
      }),
    ]);

    const successes = [first, second].filter((r) => r.ok);
    const denials = [first, second].filter((r) => !r.ok);

    assert.equal(successes.length, 1);
    assert.equal(denials.length, 1);
    assert.equal(drafts.size, 2);
    assert.equal(denials[0].denial.code, "DRAFT_LIMIT_REACHED");
    assert.equal(denials[0].denial.requiresUpgrade, true);
    assert.equal(denials[0].denial.quota.draftCount, 2);
    assert.equal(denials[0].denial.quota.maxDrafts, 2);
  });

  it("isolates draft counts per store", async () => {
    const countsByStore = new Map<string, number>([
      ["store-a", 2],
      ["store-b", 0],
    ]);
    const future = new Date(Date.now() + 30 * 86_400_000);

    const db = {
      async runInTransaction<T>(
        fn: (tx: DraftThemeCreationTxClient) => Promise<T>,
      ): Promise<T> {
        return fn({
          async acquireDraftLock() {},
          store: {
            async findUnique() {
              return { plan: "GROW", planStatus: "ACTIVE", planExpiresAt: future };
            },
          },
          storeTheme: {
            async count({ where }) {
              return countsByStore.get(where.storeId) ?? 0;
            },
          },
        });
      },
    };

    const resA = await runDraftThemeCreationInTx(db, "store-a", async () => "new-a");
    const resB = await runDraftThemeCreationInTx(db, "store-b", async () => {
      countsByStore.set("store-b", (countsByStore.get("store-b") ?? 0) + 1);
      return "new-b";
    });

    assert.equal(resA.ok, false);
    assert.equal(resB.ok, true);
    assert.equal(countsByStore.get("store-a"), 2);
    assert.equal(countsByStore.get("store-b"), 1);
  });
});

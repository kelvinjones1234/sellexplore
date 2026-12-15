import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  formatCountdown,
  getInitialPasswordResetCooldownSeconds,
  parsePendingPasswordResetCookie,
  PASSWORD_RESET_RESEND_COOLDOWN_MS,
  PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
  serializePendingPasswordResetCookie,
} from "@/src/lib/auth/password-recovery-state";
import { recordRateLimitAttempt, resetRateLimit } from "@/src/lib/auth/rate-limit";

const TEST_EMAIL = "merchant.reset.test@example.com";
const OTHER_EMAIL = "other.reset.test@example.com";

afterEach(() => {
  resetRateLimit("auth:recovery:cooldown", TEST_EMAIL);
  resetRateLimit("auth:recovery:cooldown", OTHER_EMAIL);
});

describe("formatCountdown", () => {
  it("formats seconds up to 60s and clamps negatives to 0s", () => {
    assert.equal(formatCountdown(-10), "0s");
    assert.equal(formatCountdown(0), "0s");
    assert.equal(formatCountdown(1), "1s");
    assert.equal(formatCountdown(59), "59s");
    assert.equal(formatCountdown(60), "60s");
  });

  it("formats durations above 60 seconds into minutes and seconds", () => {
    assert.equal(formatCountdown(61), "1m 1s");
    assert.equal(formatCountdown(120), "2m");
    assert.equal(formatCountdown(899), "14m 59s");
  });
});

describe("pending password reset cookie helpers", () => {
  it("round-trips a normalized email and bounded cooldown deadline", () => {
    const nowMs = 1_700_000_000_000;
    const raw = serializePendingPasswordResetCookie(
      "  Merchant.Reset.Test@Example.COM ",
      45,
      nowMs,
    );
    const parsed = parsePendingPasswordResetCookie(raw);
    assert.deepEqual(parsed, {
      email: TEST_EMAIL,
      cooldownUntil: nowMs + 45 * 1000,
    });
  });

  it("clamps serialized cooldown seconds between 0 and max cooldown", () => {
    const nowMs = 1_700_000_000_000;
    const clampedHigh = parsePendingPasswordResetCookie(
      serializePendingPasswordResetCookie(TEST_EMAIL, 999, nowMs),
    );
    assert.equal(
      clampedHigh?.cooldownUntil,
      nowMs + PASSWORD_RESET_RESEND_COOLDOWN_SECONDS * 1000,
    );

    const clampedLow = parsePendingPasswordResetCookie(
      serializePendingPasswordResetCookie(TEST_EMAIL, -20, nowMs),
    );
    assert.equal(clampedLow?.cooldownUntil, nowMs);
  });

  it("returns null for invalid or malformed cookie payloads", () => {
    assert.equal(parsePendingPasswordResetCookie(undefined), null);
    assert.equal(parsePendingPasswordResetCookie(""), null);
    assert.equal(parsePendingPasswordResetCookie("not-json"), null);
    assert.equal(parsePendingPasswordResetCookie("[]"), null);
    assert.equal(
      parsePendingPasswordResetCookie(
        JSON.stringify({ email: "invalid-email", cooldownUntil: 12345 }),
      ),
      null,
    );
    assert.equal(
      parsePendingPasswordResetCookie(
        JSON.stringify({ email: TEST_EMAIL, cooldownUntil: "later" }),
      ),
      null,
    );
  });
});

describe("getInitialPasswordResetCooldownSeconds", () => {
  it("returns 0 for invalid emails or expired cookies", () => {
    const nowMs = 1_700_000_000_000;
    const expiredCookie = serializePendingPasswordResetCookie(
      TEST_EMAIL,
      10,
      nowMs - 20_000,
    );

    assert.equal(
      getInitialPasswordResetCooldownSeconds("invalid", expiredCookie, nowMs),
      0,
    );
    assert.equal(
      getInitialPasswordResetCooldownSeconds(TEST_EMAIL, expiredCookie, nowMs),
      0,
    );
  });

  it("returns remaining cooldown seconds only when the cookie email matches", () => {
    const nowMs = 1_700_000_000_000;
    const cookie = serializePendingPasswordResetCookie(TEST_EMAIL, 42, nowMs);

    assert.equal(
      getInitialPasswordResetCooldownSeconds(
        `  ${TEST_EMAIL.toUpperCase()} `,
        cookie,
        nowMs + 5_000,
      ),
      37,
    );
    assert.equal(
      getInitialPasswordResetCooldownSeconds(OTHER_EMAIL, cookie, nowMs + 5_000),
      0,
    );
  });

  it("reflects active in-memory cooldown and takes the maximum with cookie cooldown", () => {
    recordRateLimitAttempt(
      "auth:recovery:cooldown",
      TEST_EMAIL,
      PASSWORD_RESET_RESEND_COOLDOWN_MS,
    );

    const nowMs = Date.now();
    const shorterCookie = serializePendingPasswordResetCookie(
      TEST_EMAIL,
      15,
      nowMs,
    );
    const cooldown = getInitialPasswordResetCooldownSeconds(
      TEST_EMAIL,
      shorterCookie,
      nowMs,
    );

    assert.ok(cooldown >= 58 && cooldown <= PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
  });
});

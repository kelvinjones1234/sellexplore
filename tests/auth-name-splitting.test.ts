import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  combineFullName,
  resolveUserNames,
  splitFullName,
  validateFullName,
} from "@/src/lib/auth/validation";

describe("validateFullName", () => {
  it("trims outer whitespace and collapses internal whitespace runs", () => {
    assert.deepEqual(validateFullName("  Adaeze   Okafor  "), {
      valid: true,
      value: "Adaeze Okafor",
    });
    assert.deepEqual(validateFullName("Adaeze\t\nChidinma   Okafor"), {
      valid: true,
      value: "Adaeze Chidinma Okafor",
    });
  });

  it("accepts single-word and multi-word valid names", () => {
    assert.deepEqual(validateFullName("Ada"), { valid: true, value: "Ada" });
    assert.deepEqual(validateFullName("Al"), { valid: true, value: "Al" });
    assert.deepEqual(validateFullName("Jean Luc Picard"), {
      valid: true,
      value: "Jean Luc Picard",
    });
  });

  it("rejects empty, blank, too-short, and too-long names", () => {
    const empty = validateFullName("");
    assert.equal(empty.valid, false);
    assert.equal(empty.error, "Enter your full name.");

    const blank = validateFullName("     ");
    assert.equal(blank.valid, false);
    assert.equal(blank.error, "Enter your full name.");

    const short = validateFullName("A");
    assert.equal(short.valid, false);
    assert.equal(short.error, "Enter your full name.");

    const nonString = validateFullName(null);
    assert.equal(nonString.valid, false);
    assert.equal(nonString.error, "Enter your full name.");

    const tooLong = validateFullName("A".repeat(121));
    assert.equal(tooLong.valid, false);
    assert.equal(tooLong.error, "Full name must be 120 characters or fewer.");
  });
});

describe("splitFullName", () => {
  it("splits a two-word name into firstName and lastName", () => {
    assert.deepEqual(splitFullName("Adaeze Okafor"), {
      firstName: "Adaeze",
      lastName: "Okafor",
    });
  });

  it("keeps middle or compound surnames in lastName", () => {
    assert.deepEqual(splitFullName("Adaeze Chidinma Okafor"), {
      firstName: "Adaeze",
      lastName: "Chidinma Okafor",
    });
  });

  it("handles single-word names with empty lastName", () => {
    assert.deepEqual(splitFullName("Adaeze"), {
      firstName: "Adaeze",
      lastName: "",
    });
  });

  it("normalizes extra spaces, tabs, and newlines", () => {
    assert.deepEqual(splitFullName("  Adaeze \t  Okafor \n Jr.  "), {
      firstName: "Adaeze",
      lastName: "Okafor Jr.",
    });
  });

  it("handles empty, null, and undefined inputs", () => {
    assert.deepEqual(splitFullName(""), { firstName: "", lastName: "" });
    assert.deepEqual(splitFullName("   \t\n  "), {
      firstName: "",
      lastName: "",
    });
    assert.deepEqual(splitFullName(null), { firstName: "", lastName: "" });
    assert.deepEqual(splitFullName(undefined), { firstName: "", lastName: "" });
  });

  it("round-trips losslessly with combineFullName", () => {
    for (const fullName of [
      "Adaeze Okafor",
      "Adaeze Chidinma Okafor",
      "Adaeze",
    ]) {
      const { firstName, lastName } = splitFullName(fullName);
      assert.equal(combineFullName("", firstName, lastName), fullName);
    }
  });
});

describe("resolveUserNames", () => {
  it("returns populated firstName and lastName directly", () => {
    assert.deepEqual(
      resolveUserNames({
        name: "Old Name",
        firstName: "  Adaeze ",
        lastName: "  Okafor  ",
      }),
      { firstName: "Adaeze", lastName: "Okafor" },
    );
  });

  it("preserves an intentionally cleared lastName when firstName is populated", () => {
    assert.deepEqual(
      resolveUserNames({
        name: "Adaeze Okafor",
        firstName: "Adaeze",
        lastName: null,
      }),
      { firstName: "Adaeze", lastName: "" },
    );
  });

  it("falls back to splitting name for legacy users without firstName or lastName", () => {
    assert.deepEqual(
      resolveUserNames({
        name: "Adaeze Chidinma Okafor",
        firstName: null,
        lastName: null,
      }),
      { firstName: "Adaeze", lastName: "Chidinma Okafor" },
    );
  });

  it("falls back to splitting name when firstName and lastName are whitespace-only", () => {
    assert.deepEqual(
      resolveUserNames({
        name: "  Adaeze   Okafor ",
        firstName: "   ",
        lastName: "\t",
      }),
      { firstName: "Adaeze", lastName: "Okafor" },
    );
  });
});

describe("combineFullName", () => {
  it("combines normalized first and last names", () => {
    assert.equal(
      combineFullName("Fallback", "  Adaeze ", "  Chidinma   Okafor "),
      "Adaeze Chidinma Okafor",
    );
  });

  it("omits cleared lastName cleanly", () => {
    assert.equal(combineFullName("Adaeze Okafor", "Adaeze", null), "Adaeze");
    assert.equal(combineFullName("Adaeze Okafor", "Adaeze", "   "), "Adaeze");
  });

  it("falls back to normalized fallbackFullName when both parts are empty", () => {
    assert.equal(
      combineFullName("  Adaeze   Okafor ", "", null),
      "Adaeze Okafor",
    );
  });
});

import { describe, expect, it } from "vitest";
import { CHECKED_KEYS, findDifferences } from "./check-manifest.ts";

describe("findDifferences", () => {
  it("treats a missing key as an empty list", () => {
    expect(findDifferences({}, { permissions: [] })).toEqual([]);
  });

  it("accepts approved entries in any order", () => {
    expect(
      findDifferences(
        { permissions: ["alarms", "storage"] },
        { permissions: ["storage", "alarms"] },
      ),
    ).toEqual([]);
  });

  it.each(CHECKED_KEYS)("rejects an unapproved entry in %s", (key) => {
    expect(findDifferences({ [key]: ["extra"] }, {})).toEqual([
      `${key}: "extra" is not approved`,
    ]);
  });

  it("rejects an approved entry that is missing from the manifest", () => {
    expect(findDifferences({}, { permissions: ["storage"] })).toEqual([
      'permissions: "storage" is approved but missing from the manifest',
    ]);
  });

  it("rejects an approved permission that moved to another list", () => {
    expect(
      findDifferences(
        { permissions: ["notifications"] },
        { optional_permissions: ["notifications"] },
      ),
    ).toHaveLength(2);
  });

  it("rejects a value that is not a list", () => {
    expect(() => findDifferences({ permissions: "tabs" }, {})).toThrow("must be a list");
  });
});

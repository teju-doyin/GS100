import { describe, expect, it } from "vitest";
import { indexingOn } from "./indexing";

describe("indexingOn (SITE_INDEXING)", () => {
  it("is on only for exactly \"on\"", () => {
    expect(indexingOn({ SITE_INDEXING: "on" })).toBe(true);
    expect(indexingOn({ SITE_INDEXING: " on " })).toBe(true);
  });
  it("is off when unset, empty or anything else", () => {
    for (const v of [undefined, "", "off", "true", "1", "yes", "ON", "On"]) {
      expect(indexingOn({ SITE_INDEXING: v })).toBe(false);
    }
  });
});

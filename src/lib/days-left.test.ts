import { describe, expect, it } from "vitest";
import { daysLeft } from "./days-left";

describe("daysLeft (PRD 4.1)", () => {
  it("counts whole days, rounding up", () => {
    expect(daysLeft("2027-02-01", new Date("2027-01-31T12:00:00Z"))).toBe(2);
    expect(daysLeft("2027-02-01", new Date("2026-12-13T00:00:00Z"))).toBe(51);
  });
  it("is 1 on the closing day itself", () => {
    expect(daysLeft("2027-02-01", new Date("2027-02-01T09:00:00Z"))).toBe(1);
    expect(daysLeft("2027-02-01", new Date("2027-02-01T23:59:00Z"))).toBe(1);
  });
  it("is null once the call has closed (end of the day, UK time)", () => {
    expect(daysLeft("2027-02-01", new Date("2027-02-02T00:00:00Z"))).toBeNull();
  });
  it("uses UK summer time: closes at 23:59 BST, which is 22:59 UTC", () => {
    expect(daysLeft("2027-06-30", new Date("2027-06-30T22:30:00Z"))).toBe(1);
    expect(daysLeft("2027-06-30", new Date("2027-06-30T23:00:00Z"))).toBeNull();
  });
});

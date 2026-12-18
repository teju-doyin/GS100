import { describe, expect, it } from "vitest";
import { config, formatDate } from "@/lib/config";
import { landing } from "./landing";

const allText = JSON.stringify(landing);

describe("landing copy (PRD 4.1, 12)", () => {
  it("never shows the design's old dates (no longer working dates)", () => {
    for (const old of ["7 December 2026", "1 February 2027", "15 April 2027"]) {
      expect(allText).not.toContain(old);
    }
  });

  it("hides the closing date while none is set", () => {
    if (config.closingDate === null) {
      expect(landing.closingDate).toBeNull();
      expect(landing.topBar.closes).toBeNull();
      expect(landing.datesCard.closesLine).toBeNull();
    } else {
      expect(landing.topBar.closes).toContain(formatDate(config.closingDate));
    }
  });

  it("takes the list announcement date from config", () => {
    const iso = config.keyDates.find((d) => d.label.startsWith("List announced"))!.date;
    expect(landing.datesCard.rows[0].value).toBe(formatDate(iso));
  });

  it("never shows [TBC] text (decision 58): the Summit row and dates are left out while not set", () => {
    expect(allText).not.toContain("[TBC");
    expect(landing.datesCard.rows.map((r) => r.label)).toEqual(["List announced"]);
    expect(landing.whyApply.items[3].body).toBe("Listed businesses are invited to the Alitheia Gender Smart Business Summit.");
    expect(landing.howItWorks.steps[0].body).not.toContain("Open");
    expect(landing.howItWorks.steps[4].body).toBe("A judge ranks the strongest businesses into a top three, revealed at the Summit.");
    expect(landing.champions.stats[2].label).toBe("Champions");
  });

  it("takes the programme name and list size from config", () => {
    expect(landing.hero.eyebrow).toContain(config.programmeName);
    expect(landing.hero.title).toContain(String(config.listSize));
  });

  it("Overview card: the PRD 4.1 facts; Closes hidden while no closing date is set", () => {
    expect(landing.overview.rows.map((r) => `${r.label}: ${r.value}`)).toEqual([
      "Organiser: Alitheia Capital",
      "Location: United Kingdom",
      "Business size: 5 to 250 employees",
      "Categories: Five. Enter one to five",
      "Entry: Free",
    ]);
    if (config.closingDate === null) expect(landing.overview.closes).toBeNull();
    else expect(landing.overview.closes).toBe(`Closes ${formatDate(config.closingDate)}`);
    expect(landing.overview.daysLeft).toEqual({ one: "day left", other: "days left" });
  });

  it("lists all five categories from form-content.json", () => {
    expect(landing.categories.items.map((c) => c.code)).toEqual(["C1", "C2", "C3", "C4", "C5"]);
    expect(landing.categories.items.every((c) => c.body.length > 0)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { toggleOption } from "./options";

const options = [
  { value: "a" },
  { value: "b" },
  { value: "none_of_these", exclusive: true },
];

describe("toggleOption (PRD 5.5)", () => {
  it("adds and removes ordinary options", () => {
    expect(toggleOption([], "a", true, options)).toEqual(["a"]);
    expect(toggleOption(["a"], "b", true, options)).toEqual(["a", "b"]);
    expect(toggleOption(["a", "b"], "a", false, options)).toEqual(["b"]);
  });

  it("ticking the exclusive option clears the others", () => {
    expect(toggleOption(["a", "b"], "none_of_these", true, options)).toEqual(["none_of_these"]);
  });

  it("ticking another option clears the exclusive one", () => {
    expect(toggleOption(["none_of_these"], "a", true, options)).toEqual(["a"]);
  });

  it("unticking the exclusive option leaves nothing ticked", () => {
    expect(toggleOption(["none_of_these"], "none_of_these", false, options)).toEqual([]);
  });

  it("does not duplicate a value ticked twice", () => {
    expect(toggleOption(["a"], "a", true, options)).toEqual(["a"]);
  });
});

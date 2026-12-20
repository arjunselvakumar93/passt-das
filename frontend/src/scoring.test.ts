import { describe, expect, it } from "vitest";
import { analyze, category } from "./scoring";
import cases from "../tests/python-reference.json";

describe("Python reference parity", () => {
  for (const fixture of cases) {
    it(fixture.name, () => {
      expect(analyze(fixture.resume, fixture.job)).toEqual(fixture.expected);
    });
  }
});

it.each([
  [0, "Low Match"],
  [49, "Low Match"],
  [50, "Partial Match"],
  [69, "Partial Match"],
  [70, "Good Match"],
  [84, "Good Match"],
  [85, "Strong Match"],
  [100, "Strong Match"],
])("classifies %s", (score, expected) =>
  expect(category(Number(score))).toBe(expected),
);

import { describe, expect, it } from "vitest";
import { fileError, words } from "./validation";
describe("input validation", () => {
  it("counts words", () => expect(words("  one\n two  ")).toBe(2));
  it("accepts supported files", () =>
    expect(fileError(new File(["x"], "resume.PDF"))).toBe(""));
  it("rejects invalid files", () =>
    expect(fileError(new File(["x"], "resume.txt"))).toBeTruthy());
  it("rejects empty files", () =>
    expect(fileError(new File([], "resume.docx"))).toBeTruthy());
});

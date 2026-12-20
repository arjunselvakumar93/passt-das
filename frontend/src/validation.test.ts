import { describe, expect, it } from "vitest";
import { fileError, words } from "./validation";
describe("input validation", () => {
  it("counts words", () => expect(words("  one\n two  ")).toBe(2));
  it("accepts supported files", () =>
    expect(fileError(new File(["x"], "resume.PDF"))).toBe(""));
  it("rejects invalid files", () =>
    expect(fileError(new File(["x"], "resume.txt"))).toBeTruthy());
  it("rejects empty files", () =>
    expect(fileError(new File([], "resume.docx"))).toContain("empty"));
  it("rejects oversized files distinctly", () =>
    expect(
      fileError(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "resume.pdf")),
    ).toContain("5 MB limit"));
});

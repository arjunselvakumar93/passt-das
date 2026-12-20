import { test, expect } from "@playwright/test";
import path from "node:path";
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";

async function screenshot(page: Page, name: string) {
  if (process.env.PASSTDAS_CAPTURE_SCREENSHOTS === "1") {
    await page.screenshot({ path: `../docs/${name}.png`, fullPage: true });
  }
}
test("complete workflow and mobile layout", async ({ page, baseURL }) => {
  const unexpectedRequests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (
      request.method() !== "GET" ||
      url.origin !== new URL(baseURL!).origin ||
      !url.pathname.startsWith("/passt-das/")
    ) {
      unexpectedRequests.push(request.method() + " " + url.pathname);
      await route.abort();
    } else await route.continue();
  });
  await page.goto("./");
  await screenshot(page, "landing");
  await page
    .getByLabel("Your resume")
    .setInputFiles(path.resolve("tests/synthetic.pdf"));
  await page
    .getByLabel("Job description")
    .fill(
      "Required: Python and SQL to build reliable data pipelines and reports.",
    );
  await screenshot(page, "upload");
  await page.getByRole("button", { name: "Check compatibility" }).click();
  await expect(
    page.getByRole("heading", { name: "Your match analysis" }),
  ).toBeVisible();
  await expect(page.getByText("Strong Match")).toBeVisible();
  await expect(page.locator(".score-visual strong")).toHaveText("100");
  await expect(
    page
      .locator(".tag-section")
      .filter({ hasText: "Matched required skills" })
      .getByText("Python"),
  ).toBeVisible();
  await screenshot(page, "results");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF report" }).click();
  const report = await download;
  expect(report.suggestedFilename()).toBe("passt-das-report.pdf");
  const contents = await readFile((await report.path())!);
  expect(contents.subarray(0, 5).toString()).toBe("%PDF-");
  expect(contents.toString("latin1")).toContain("100/100 - Strong Match");
  await page.getByRole("button", { name: "Analyze another resume" }).click();
  await expect(page.getByLabel("Job description")).toHaveValue("");
  await page.getByRole("button", { name: "Check compatibility" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page
    .getByLabel("Your resume")
    .setInputFiles(path.resolve("tests/synthetic.pdf"));
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Drag and drop your resume")).toBeVisible();
  await page
    .getByLabel("Your resume")
    .setInputFiles(path.resolve("tests/synthetic-partial.docx"));
  await page
    .getByLabel("job description")
    .fill(
      "Required: Python and Docker to build reliable data pipelines and reports.",
    );
  await page.getByRole("button", { name: "Check compatibility" }).click();
  await expect(
    page.getByRole("heading", { name: "Your match analysis" }),
  ).toBeVisible();
  await expect(
    page.locator(".tag.amber").filter({ hasText: "Docker" }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("If you have experience with Docker", { exact: false }),
  ).toBeVisible();
  await screenshot(page, "partial-match");
  await page.getByRole("button", { name: "Analyze another resume" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Check compatibility" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await screenshot(page, "mobile");
  expect(unexpectedRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test("validation, replacement and malformed document", async ({ page }) => {
  await page.goto("./");
  const resume = page.getByLabel("Your resume");
  await resume.setInputFiles({
    name: "invalid.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByRole("alert")).toHaveText(
    "Choose a PDF or DOCX file.",
  );
  await resume.setInputFiles(path.resolve("tests/synthetic.pdf"));
  await resume.setInputFiles(path.resolve("tests/synthetic-partial.docx"));
  await expect(page.getByText("synthetic-partial.docx")).toBeVisible();
  await page
    .getByLabel("Job description")
    .fill(
      "Required: Python and SQL to build reliable data pipelines and reports.",
    );
  await resume.setInputFiles({
    name: "broken.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("invalid"),
  });
  await page.getByRole("button", { name: "Check compatibility" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "This file is not a valid PDF. Check its extension or export a new PDF.",
  );
  await expect(
    page.getByRole("button", { name: "Check compatibility" }),
  ).toBeEnabled();
});

test("scanned PDF produces a helpful error", async ({ page }) => {
  await page.goto("./");
  await page
    .getByLabel("Your resume")
    .setInputFiles(path.resolve("tests/synthetic-scan.pdf"));
  await page
    .getByLabel("Job description")
    .fill(
      "Required: Python and SQL to build reliable data pipelines and reports.",
    );
  await page.getByRole("button", { name: "Check compatibility" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "No readable resume text found",
  );
});

test("keyboard navigation and self-hosted fonts", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => ({
    sans: document.fonts.check('500 16px "IBM Plex Sans"'),
    mono: document.fonts.check('400 12px "IBM Plex Mono"'),
    body: getComputedStyle(document.body).fontFamily,
    count: getComputedStyle(document.querySelector(".word-count")!).fontFamily,
  }));
  expect(fonts.sans && fonts.mono).toBe(true);
  expect(fonts.body).toContain("IBM Plex Sans");
  expect(fonts.count).toContain("IBM Plex Mono");
  for (const control of [
    page.getByRole("link", { name: "PasstDas home" }),
    page.getByRole("link", { name: "How it works" }),
    page.getByRole("link", { name: "GitHub" }).first(),
    page.getByRole("button", { name: "Browse files" }),
    page.getByLabel("Job description"),
    page.getByRole("button", { name: "Check compatibility" }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
  }
});

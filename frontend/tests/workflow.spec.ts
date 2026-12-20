import { test, expect } from "@playwright/test";
import path from "node:path";
import { readFile } from "node:fs/promises";
test("complete workflow and mobile layout", async ({ page }) => {
  await page.goto("/");
  await page.screenshot({ path: "../docs/landing.png", fullPage: true });
  await page
    .getByLabel("Your resume")
    .setInputFiles(path.resolve("tests/synthetic.pdf"));
  await page
    .getByLabel("Job description")
    .fill(
      "Required: Python and SQL to build reliable data pipelines and reports.",
    );
  await page.screenshot({ path: "../docs/upload.png", fullPage: true });
  await page.getByRole("button", { name: "Analyze match" }).click();
  await expect(
    page.getByRole("heading", { name: "Your match analysis" }),
  ).toBeVisible();
  await expect(page.getByText("Strong Match")).toBeVisible();
  await expect(page.locator(".ring strong")).toHaveText("100");
  await page.screenshot({ path: "../docs/results.png", fullPage: true });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF report" }).click();
  const report = await download;
  expect(report.suggestedFilename()).toBe("passt-das-report.pdf");
  expect(
    (await readFile((await report.path())!)).subarray(0, 5).toString(),
  ).toBe("%PDF-");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByLabel("Job description")).toHaveValue("");
  await page.getByRole("button", { name: "Analyze match" }).click();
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
  await page.getByRole("button", { name: "Analyze match" }).click();
  await expect(
    page.getByRole("heading", { name: "Your match analysis" }),
  ).toBeVisible();
  await expect(
    page.locator(".tag.amber").filter({ hasText: "Docker" }).first(),
  ).toBeVisible();
  await page.screenshot({ path: "../docs/partial-match.png", fullPage: true });
  await page.getByRole("button", { name: "Start over" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Analyze match" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "../docs/mobile.png", fullPage: true });
});

test("validation, replacement, pending state and API failure", async ({
  page,
}) => {
  await page.goto("/");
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
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/analyze", async (route) => {
    await pending;
    await route.fulfill({
      status: 422,
      json: { detail: "The document could not be read." },
    });
  });
  await page.getByRole("button", { name: "Analyze match" }).click();
  await expect(page.getByRole("button", { name: "Analyzing…" })).toBeDisabled();
  release();
  await expect(page.getByRole("alert")).toHaveText(
    "The document could not be read.",
  );
  await expect(
    page.getByRole("button", { name: "Analyze match" }),
  ).toBeEnabled();
});

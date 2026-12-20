import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

const job =
  "Required: Python, SQL, Docker, Git, JavaScript and React for reliable pipelines in München.\nPreferred: Excel";
const fixture = (name: string) => path.resolve("tests/documents", name);
const submit = (page: Page) =>
  page.getByRole("button", { name: "Check compatibility" }).click();

async function select(page: Page, name: string) {
  await page.getByLabel("Your resume").setInputFiles(fixture(name));
}

for (const name of [
  "standard.pdf",
  "word-style.pdf",
  "browser-export.pdf",
  "latex-style.pdf",
  "canva-style.pdf",
  "two-column.pdf",
  "multipage.pdf",
  "standard.docx",
  "table.docx",
  "strict.docx",
]) {
  test(`extracts and analyzes ${name}`, async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const unexpected: string[] = [];
    const errors: string[] = [];
    const workerResponses = new Set<string>();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" ||
        /setting up fake worker/i.test(message.text())
      )
        errors.push(message.text());
    });
    page.on("response", (response) => {
      if (
        /pdf\.worker-[^/]+\.js$/.test(new URL(response.url()).pathname) &&
        response.ok() &&
        /javascript|ecmascript/.test(response.headers()["content-type"] ?? "")
      ) {
        workerResponses.add(response.url());
      }
    });
    await page.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (
        request.method() !== "GET" ||
        url.origin !== origin ||
        !url.pathname.startsWith("/passt-das/")
      ) {
        unexpected.push(request.method() + " " + url.pathname);
        await route.abort();
      } else await route.continue();
    });
    await page.goto("./");
    await select(page, name);
    await page.getByLabel("Job description").fill(job);
    await submit(page);
    await expect(
      page.getByRole("heading", { name: "Your match analysis" }),
    ).toBeVisible();
    const matched = page
      .locator(".tag-section")
      .filter({ hasText: "Matched required skills" });
    for (const skill of ["Python", "SQL", "Docker", "Git", "React"]) {
      await expect(matched.getByText(skill, { exact: true })).toBeVisible();
    }
    if (name !== "strict.docx")
      await expect(
        matched.getByText("JavaScript", { exact: true }),
      ).toBeVisible();
    if (
      ["standard.pdf", "standard.docx", "table.docx", "multipage.pdf"].includes(
        name,
      )
    ) {
      await expect(
        page
          .locator(".tag-section")
          .filter({ hasText: "Matched keywords" })
          .getByText("münchen", { exact: true }),
      ).toBeVisible();
    }
    if (name === "table.docx")
      await expect(
        page
          .locator(".tag-section")
          .filter({ hasText: "Matched preferred skills" })
          .getByText("Excel", { exact: true }),
      ).toBeVisible();
    if (name.endsWith(".pdf")) {
      expect(workerResponses.size).toBeGreaterThan(0);
    }
    if (["multipage.pdf", "table.docx"].includes(name)) {
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download PDF report" }).click();
      expect((await download).suggestedFilename()).toBe("passt-das-report.pdf");
    }
    expect(unexpected).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("valid PDF works without modern Promise.withResolvers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(Promise, "withResolvers");
  });
  // PDF.js runs in a separate worker realm. Simulate the missing method
  // there as well, so the test exercises both compatibility shims.
  await page.route("**/pdf.worker-*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({
      response,
      body:
        body.length > 100000 ? "delete Promise.withResolvers;\n" + body : body,
    });
  });
  await page.goto("./");
  await select(page, "standard.pdf");
  await page.getByLabel("Job description").fill(job);
  await submit(page);
  await expect(
    page.getByRole("heading", { name: "Your match analysis" }),
  ).toBeVisible();
});

test("parser initialization failure is distinguished from corrupt documents", async ({
  page,
}) => {
  await page.route("**/pdf.worker-*.js", (route) => route.abort());
  await page.goto("./");
  await select(page, "standard.pdf");
  await page.getByLabel("Job description").fill(job);
  await submit(page);
  await expect(page.getByRole("alert")).toContainText("PDF_INIT");
});

test("actionable document failures and retry without refreshing", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByLabel("Job description").fill(job);
  for (const [name, message] of [
    ["encrypted.pdf", "password-protected"],
    ["corrupted.pdf", "corrupted or invalid"],
    ["empty.pdf", "empty or has outlined text"],
    ["empty.docx", "contains no readable text"],
    ["invalid.docx", "not a valid DOCX"],
  ]) {
    await select(page, name);
    await submit(page);
    await expect(page.getByRole("alert")).toContainText(message);
  }
  await page.getByLabel("Your resume").setInputFiles({
    name: "renamed.docx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("%PDF-1.7"),
  });
  await submit(page);
  await expect(page.getByRole("alert")).toContainText("not a valid DOCX");
  const { readFile } = await import("node:fs/promises");
  await page.getByLabel("Your resume").setInputFiles({
    name: "standard.docx",
    mimeType: "application/octet-stream",
    buffer: await readFile(fixture("standard.docx")),
  });
  await submit(page);
  await expect(
    page.getByRole("heading", { name: "Your match analysis" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

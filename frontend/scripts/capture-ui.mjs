import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

const phase = process.argv[2];
if (!["before", "after"].includes(phase))
  throw new Error("Specify before or after.");
const destination = path.resolve("../docs/v1.1", phase);
await mkdir(destination, { recursive: true });
await mkdir(".visual-reports", { recursive: true });
const url = "http://127.0.0.1:4180/passt-das/";
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    "4180",
    "--strictPort",
  ],
  { stdio: "inherit" },
);
const browser = await chromium.launch();
try {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error("Preview server stopped.");
    if (
      await fetch(url)
        .then((response) => response.ok)
        .catch(() => false)
    )
      break;
    if (attempt === 99) throw new Error("Preview server did not start.");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["laptop", 1280, 800],
    ["tablet", 768, 1024],
    ["mobile", 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(destination, `${name}-home.png`) });
    const check = page.getByRole("button", {
      name: /Analyze match|Check compatibility/,
    });
    await check.click();
    await page.getByRole("alert").waitFor();
    if (name === "desktop" || name === "mobile") {
      await page.screenshot({
        path: path.join(destination, `${name}-error.png`),
        fullPage: true,
      });
    }
    await page
      .getByLabel("Your resume")
      .setInputFiles(path.resolve("tests/synthetic-partial.docx"));
    await page
      .getByLabel("Job description")
      .fill(
        "Required: Python and Docker to build reliable data pipelines and reports.",
      );
    if (name === "desktop")
      await page.screenshot({
        path: path.join(destination, "desktop-upload.png"),
        fullPage: true,
      });
    await check.click();
    await page.getByRole("heading", { name: "Your match analysis" }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: path.join(destination, `${name}-results.png`),
      fullPage: true,
    });
    if (name === "desktop") {
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download PDF report" }).click();
      await (await download).saveAs(`.visual-reports/${phase}.pdf`);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    if (overflow || errors.length)
      throw new Error(
        `${name}: overflow=${overflow}, errors=${errors.join(", ")}`,
      );
    await page.close();
    console.log(`${phase} ${name} ${width} × ${height} captured`);
  }
} finally {
  await browser.close();
  server.kill();
}

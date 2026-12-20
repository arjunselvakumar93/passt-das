import { defineConfig } from "@playwright/test";
const production = process.env.PASSTDAS_PRODUCTION_TEST === "1";
const live = process.env.PASSTDAS_LIVE_URL;
const frontend =
  live ||
  (production
    ? "http://127.0.0.1:4173/passt-das/"
    : "http://127.0.0.1:5173/passt-das/");
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: frontend },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    ...(process.env.PASSTDAS_ALL_BROWSERS === "1"
      ? [
          {
            name: "firefox",
            use: { browserName: "firefox" as const },
            testMatch: "documents.spec.ts",
          },
          {
            name: "webkit",
            use: { browserName: "webkit" as const },
            testMatch: "documents.spec.ts",
          },
        ]
      : []),
  ],
  webServer: live
    ? undefined
    : [
        {
          command: production
            ? "npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"
            : "npm run dev -- --host 127.0.0.1",
          url: frontend,
          reuseExistingServer: !production,
        },
      ],
});

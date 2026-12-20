import { defineConfig } from "@playwright/test";
const production = process.env.PASSTDAS_PRODUCTION_TEST === "1";
const frontend = production
  ? "http://127.0.0.1:4173/passt-das/"
  : "http://127.0.0.1:5173/passt-das/";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: frontend },
  webServer: [
    {
      command: production
        ? "npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"
        : "npm run dev -- --host 127.0.0.1",
      url: frontend,
      reuseExistingServer: !production,
    },
  ],
});

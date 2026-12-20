import { defineConfig } from "@playwright/test";
const production = process.env.PASSTDAS_PRODUCTION_TEST === "1";
const frontend = production ? "http://127.0.0.1:4173" : "http://127.0.0.1:5173";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: frontend },
  webServer: [
    {
      command: production
        ? "npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"
        : "npm run dev -- --host 127.0.0.1",
      env: production ? { VITE_API_URL: "http://127.0.0.1:8000" } : {},
      url: frontend,
      reuseExistingServer: !production,
    },
    {
      command: "python -m uvicorn backend.main:app --port 8000 --no-access-log",
      env: { CORS_ORIGINS: frontend },
      cwd: "..",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !production,
    },
  ],
});

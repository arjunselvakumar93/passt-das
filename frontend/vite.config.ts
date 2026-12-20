import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (command === "build" && env.VERCEL === "1") {
    const url = URL.canParse(env.VITE_API_URL ?? "")
      ? new URL(env.VITE_API_URL)
      : null;
    if (!url || url.protocol !== "https:" || url.href !== url.origin + "/") {
      throw new Error(
        "Set VITE_API_URL to the HTTPS origin of the deployed backend.",
      );
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: "http://127.0.0.1:8000",
          rewrite: (p) => p.replace(/^\/api/, ""),
        },
      },
    },
  };
});

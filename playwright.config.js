import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "test/browser",
  forbidOnly: true,
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath: process.env.LUME_CHROMIUM || undefined },
  },
  webServer: {
    gracefulShutdown: { signal: "SIGINT", timeout: 5000 },
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
  },
});

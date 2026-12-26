import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173/";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 2,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROME },
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock",
    url: baseURL,
  },
});

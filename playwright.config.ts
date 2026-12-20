import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  // Two at a time with extra time, so a slow first page load doesn't fail a check.
  workers: 2,
  timeout: 60_000,
  use: { baseURL: "http://localhost:5173" },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: true,
  },
})

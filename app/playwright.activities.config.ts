import { defineConfig, devices } from "@playwright/test";
// E2E Aktivitas memakai layanan tiruan Supabase (PGlite + migrasi asli) khusus uji.
// Aplikasi berjalan tanpa jalur bypass: sesi, RLS, dan RPC tetap diperiksa seperti biasa.
const MOCK_PORT = 54329;
export default defineConfig({
  testDir: "./tests/e2e-activities",
  workers: 1,
  fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:3101", trace: "retain-on-failure" },
  projects: [{ name: "mobile-chromium", use: { ...devices["Pixel 7"] } }],
  webServer: [
    {
      command: "node tests/e2e-activities/mock-supabase.mjs",
      url: `http://127.0.0.1:${MOCK_PORT}/health`,
      reuseExistingServer: false,
      env: { MOCK_SUPABASE_PORT: String(MOCK_PORT) }
    },
    {
      command: "npm run dev -- --port 3101",
      url: "http://127.0.0.1:3101/login",
      reuseExistingServer: false,
      timeout: 180000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "e2e-mock-publishable-key",
        OWNER_EMAIL: "owner@example.test",
        APP_URL: "http://127.0.0.1:3101"
      }
    }
  ]
});

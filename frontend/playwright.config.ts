import { defineConfig, devices } from '@playwright/test'

// Needs the API and the frontend running against a database used only for
// tests (see README, "Pruebas end-to-end"):
//   E2E_BASE_URL       frontend URL (default http://localhost:5173)
//   E2E_DATABASE_URL   database of that API; every test restores the demo
//                      data in it with `manage.py seed_demo --reset` (required)
//   E2E_PYTHON         Python of the backend (default .venv/bin/python)
//   E2E_SLOWMO_FACTOR  multiplies the timeouts on a loaded machine (default 1)
const factor = Number(process.env.E2E_SLOWMO_FACTOR ?? 1)

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000 * factor,
  expect: { timeout: 5_000 * factor },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], channel: process.env.E2E_CHANNEL ?? 'chrome' } },
    { name: 'movil', use: { ...devices['Pixel 7'], channel: process.env.E2E_CHANNEL ?? 'chrome' } },
  ],
})

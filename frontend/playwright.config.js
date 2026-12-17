import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

// The browser tests run against their own backend with a throw-away database and upload folder, so the real data is
// never touched. Both servers start by themselves (and stop again); ports are chosen to not collide with a running
// tracker on 8000 / 5173 (E2E_WEB_PORT and E2E_API_PORT change them when something else uses these ports).
const API_PORT = Number(process.env.E2E_API_PORT ?? 8021)
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5190)
const dataDir = process.env.TRACKER_E2E_DATA ?? mkdtempSync(join(tmpdir(), 'tracker-e2e-'))
const python = process.env.PYTHON ?? 'python'
const BROWSER = process.env.E2E_BROWSER ?? 'edge'
if (!['edge', 'chromium', 'firefox', 'webkit'].includes(BROWSER)) throw new Error(`E2E_BROWSER must be edge, chromium, firefox or webkit, not "${BROWSER}"`)

export default defineConfig({
  testDir: 'e2e',
  // One shared database: tests clear it before they start, so they must not run at the same time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // The extra reporter writes the results for the Allure dashboard, one folder per browser (see TESTING.md).
  // The list reporter stays, and in CI the github reporter shows the failures as annotations.
  reporter: [
    ['list'],
    ...(process.env.GITHUB_ACTIONS ? [['github']] : []),
    ['allure-playwright', { resultsDir: `../allure-results/browser-${BROWSER}`, detail: true }],
  ],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'de-DE',
    viewport: { width: 1280, height: 900 },
    // Microsoft Edge is used by default because it is on every Windows machine. E2E_BROWSER picks another one:
    // chromium, firefox or webkit (install it once with `npx playwright install <name>`).
    browserName: BROWSER === 'edge' ? 'chromium' : BROWSER,
    channel: BROWSER === 'edge' ? 'msedge' : undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: `${python} manage.py migrate --noinput && ${python} manage.py runserver ${API_PORT} --noreload`,
      cwd: '../backend',
      env: { TRACKER_DATA_DIR: dataDir },
      url: `http://localhost:${API_PORT}/api/applications/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      env: { API_URL: `http://localhost:${API_PORT}` },
      url: `http://localhost:${WEB_PORT}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})

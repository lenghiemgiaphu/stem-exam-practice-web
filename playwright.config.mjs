// Cấu hình e2e (P8). Chạy: `pnpm build && pnpm e2e` (tự `pnpm start`), hoặc đặt E2E_BASE_URL để trỏ tới server đã chạy.
// Biến tùy chọn: PW_CHROMIUM_PATH (đường dẫn Chromium có sẵn), PW_CHROMIUM_NO_SANDBOX=1 (môi trường container).
import { defineConfig } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000'
const launchOptions = {}
if (process.env.PW_CHROMIUM_PATH) launchOptions.executablePath = process.env.PW_CHROMIUM_PATH
if (process.env.PW_CHROMIUM_NO_SANDBOX === '1') launchOptions.args = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL, launchOptions, serviceWorkers: 'block', trace: 'off' },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'pnpm start', url: baseURL, reuseExistingServer: true, timeout: 60_000 },
})

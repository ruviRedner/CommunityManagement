import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './src' }),
  workers: 1,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4201',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: process.env['WHATSAPP_LOCAL_UI'] === '1' ? undefined : {
    command: 'node node_modules/vite/bin/vite.js --config apps/client/vite.config.mts --host 127.0.0.1 --port 4201 --strictPort',
    url: 'http://127.0.0.1:4201',
    reuseExistingServer: false,
    cwd: workspaceRoot,
    env: { VITE_BASE_URL: 'http://127.0.0.1:39999/api' },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  timeout: 90000,
  expect: { timeout: 15000 },
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:5180', headless: true, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: [
    {
      command: 'npm run dev -w server',
      url: 'http://127.0.0.1:4010/api/health',
      env: { PORT: '4010', HOST: '127.0.0.1', DATABASE_PATH: `./storage/e2e-${Date.now()}.sqlite`, CORS_ORIGINS: 'http://127.0.0.1:5180', WORKSPACE_KEY: '' },
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -w client -- --port 5180',
      url: 'http://127.0.0.1:5180',
      env: { VITE_API_URL: 'http://127.0.0.1:4010/api' },
      reuseExistingServer: false,
    },
  ],
});

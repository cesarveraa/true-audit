import { defineConfig, devices } from '@playwright/test';

// La demostración se prueba siempre. La versión con servidor, cuando se indica una base en PRUEBA_PG.
const base = process.env.PRUEBA_PG;
const chrome = { ...devices['Desktop Chrome'], channel: 'chrome' };

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: {
    timeout: 8_000,
  },
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
  },
  webServer: [
    { command: 'npm run start:demo', url: 'http://127.0.0.1:3100', timeout: 60_000 },
    ...(base ? [{
      command: 'npm run start', url: 'http://127.0.0.1:3200/api/salud/', timeout: 60_000,
      env: { PORT: '3200', HOSTNAME: '127.0.0.1', DATABASE_URL: base, EJEMPLOS: '1' },
    }] : []),
  ],
  projects: [
    { name: 'demostracion', testMatch: 'demostracion.spec.ts', use: { ...chrome, baseURL: 'http://127.0.0.1:3100' } },
    ...(base ? [{ name: 'servidor', testMatch: 'servidor.spec.ts', use: { ...chrome, baseURL: 'http://127.0.0.1:3200' } }] : []),
  ],
});

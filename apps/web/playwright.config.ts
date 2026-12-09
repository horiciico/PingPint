import { defineConfig, devices } from '@playwright/test'

// Runs against the production images; see docker-compose.e2e.yml.
export default defineConfig({
  testDir: './e2e',
  // One database and one client address for the login limit: run in order, one at a time.
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost', trace: 'retain-on-failure' },
  projects: [
    { name: 'journeys', testIgnore: 'rate-limit.spec.ts', use: devices['Desktop Chrome'] },
    { name: 'rate-limit', testMatch: 'rate-limit.spec.ts', dependencies: ['journeys'], use: devices['Desktop Chrome'] },
  ],
})

import { defineConfig, devices } from '@playwright/test';

const env = {
  TEST_MODE: '1',
  DATABASE_PATH: ':memory:',
  ALERT_DURATION_MS: '600',
  HOST: '127.0.0.1',
};
const command = 'node dist/server/main.js';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [
    {
      name: 'open',
      testIgnore: /(auth|twitch)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:3100' },
    },
    {
      name: 'auth',
      testMatch: /auth\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:3101' },
    },
    {
      name: 'twitch',
      testMatch: /twitch\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:3102' },
    },
  ],
  webServer: [
    {
      command,
      env: { ...env, PORT: '3100' },
      url: 'http://127.0.0.1:3100/api/config',
      reuseExistingServer: !process.env.CI,
    },
    {
      command,
      env: { ...env, PORT: '3101', ADMIN_TOKEN: 'test-token' },
      url: 'http://127.0.0.1:3101/api/config',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node e2e/fake-twitch.ts',
      url: 'http://127.0.0.1:3199/joined',
      reuseExistingServer: !process.env.CI,
    },
    {
      command,
      env: {
        ...env,
        PORT: '3102',
        TWITCH_BOT_USERNAME: 'jayjaybot',
        TWITCH_OAUTH_TOKEN: 'oauth:fake',
        TWITCH_IRC_SERVER: '127.0.0.1',
        TWITCH_IRC_PORT: '3199',
        TWITCH_IRC_SECURE: '0',
      },
      url: 'http://127.0.0.1:3102/api/config',
      reuseExistingServer: !process.env.CI,
    },
  ],
});

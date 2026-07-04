import { defineConfig, devices } from '@playwright/test';

// Force UTF-8 encoding at startup
if (typeof process !== 'undefined' && typeof process.stdout?.setEncoding === 'function') {
  process.stdout.setEncoding('utf8');
  process.stderr.setEncoding('utf8');
}

export default defineConfig({
  testDir: './tests',

  timeout: 300000,
  fullyParallel: false,
  workers: 1,

  reporter: [
    ['line'],
    ['html', { outputFolder: 'reports/html-report', open: 'never' }],
    ['allure-playwright', {
      outputFolder: 'reports/allure-results',
      detail: true,
      suiteTitle: true,
    }],
    ['junit', {
      outputFile: 'reports/junit.xml',
      stripANSIControlSequences: true,
      includeProjectInTestName: false,
      embedAnnotationsAsProperties: true,
    }],
  ],

  use: {
    outputDir: 'reports/test-results',
    headless: false,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: null,
    permissions: ['microphone', 'camera'],
    launchOptions: {
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--allow-running-insecure-content',
      ],
    },
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        headless: false,
      },
    },
  ],
});
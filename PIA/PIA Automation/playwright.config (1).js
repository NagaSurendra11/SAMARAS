import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',

  timeout: 300000,
  fullyParallel: false,
  workers: 1,

  reporter: [
    ['html', { outputFolder: 'reports/html-report', open: 'never' }],
    ['line'],
    ['allure-playwright', { outputFolder: 'reports/allure-results' }],
    ['junit', {
  outputFile: 'reports/junit.xml',
  stripANSIControlSequences: true,
  includeProjectInTestName: false,
  embedAnnotationsAsProperties: true,  
}]
  ],

  use: {
    headless: false,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: null,
    outputDir: 'reports/test-results'
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        headless: false
      }
    }
  ]
});

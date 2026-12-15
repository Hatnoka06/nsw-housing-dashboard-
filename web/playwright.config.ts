// Browser tests run against the built site. Chromium projects use the Chrome installed on this
// machine (set PW_CHANNEL=msedge to use Edge); the iOS projects use Playwright's WebKit
// (`npx playwright install webkit`). Run `npm run build` or `vite build` first.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4319;

const chromium = {
  channel: process.env.PW_CHANNEL ?? 'chrome',
  // Software WebGL, so the map also draws without a graphics card.
  launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
};

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  workers: 3,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    reducedMotion: 'reduce',
  },
  projects: [
    // A small Android phone in Chromium: the build's overflow gate runs here.
    {
      name: 'phone',
      use: { ...chromium, viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, userAgent: devices['Pixel 7'].userAgent },
    },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'ipad-portrait', use: { ...devices['iPad Pro 11'] } },
    { name: 'ipad-landscape', use: { ...devices['iPad Pro 11 landscape'] } },
    { name: 'desktop', use: { ...chromium, viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});

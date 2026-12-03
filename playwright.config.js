import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  timeout: 180000,
  use: {
    baseURL: 'http://localhost:5179',
    viewport: { width: 1280, height: 760 },
    headless: true,
    launchOptions: { executablePath: '/usr/bin/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: { command: 'npx vite --port 5179 --strictPort', port: 5179, reuseExistingServer: true },
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90000,
  expect: {
    timeout: 15000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command:
      'VITE_USE_FIREBASE_EMULATORS=true VITE_ENABLE_STORAGE=true VITE_FIREBASE_PROJECT_ID=demo-chatapp VITE_FIREBASE_STORAGE_BUCKET=demo-chatapp.appspot.com VITE_FIREBASE_DATABASE_URL=https://demo-chatapp-default-rtdb.firebaseio.com npx vite --host 127.0.0.1 --port 4173 --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/unit/**'],
  timeout: 30_000,
  retries: 1,
  workers: 2,

  use: {
    baseURL: 'https://preqal.org',
    // Don't record traces locally — only on CI failure
    trace: 'on-first-retry',
    // Capture screenshot on failure
    screenshot: 'only-on-failure',
    // Ignore the IP-redirect check that only fires on non-canonical domains
    ignoreHTTPSErrors: false,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Reporter: concise in CI, verbose locally
  /* 'github' annotates the failing line in the PR diff but writes no files, so
     the workflows' "upload playwright-report/ on failure" step was collecting a
     directory that never existed — every CI failure arrived with its screenshots,
     traces and error context discarded. The html reporter writes that directory;
     both are kept because they answer different questions. */
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : 'list',

  /* Every spec but smoke.spec.ts drives http://localhost:3000 by absolute URL,
     so those need a dev server; smoke reads the live site through baseURL and
     must NOT start one. The flag keeps the two apart: the e2e workflow sets it,
     the post-deploy smoke job does not, and neither can silently acquire the
     other's target. In CI the server is always started fresh — reusing one that
     already answers on 3000 would test whatever that server happens to be. */
  webServer: process.env.E2E_LOCAL
    ? {
        command: 'npm run dev',
        url: 'http://localhost:3000/',
        reuseExistingServer: !process.env.CI,
        /* Vite is normally ready in seconds, but this is the one step whose
           failure makes every test fail at once, and a cold or loaded runner
           is exactly when it is slowest — observed at 100s on a machine under
           load. Generous here costs nothing when the server is quick. */
        timeout: 240_000,
        /* Stand-ins, so the pages that need these settings run here as they do
           live. The robot check key is Google's public test key: it draws the
           real box and always passes. No test may reach a real inbox. */
        env: {
          VITE_SUPABASE_URL: 'https://supabase.invalid',
          VITE_SUPABASE_ANON_KEY: 'test',
          VITE_RECAPTCHA_SITE_KEY: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
        },
        stdout: 'pipe',
        stderr: 'pipe',
      }
    : undefined,
});

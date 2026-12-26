import { test, chromium, webkit } from '@playwright/test';
import fs from 'node:fs';
import { exec, spawn } from 'node:child_process';
import { promisify } from 'node:util';
/* TEMPORARY: how long until the Contact page can be seen: live, built the old way, built the new way. A fresh browser each time. Nothing is ticked, typed or sent. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const run = promisify(exec);
const env = { ...process.env, VITE_SUPABASE_URL: 'https://placeholder.supabase.co', VITE_SUPABASE_ANON_KEY: 'placeholder', VITE_RECAPTCHA_SITE_KEY: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI', PUPPETEER_EXECUTABLE_PATH: chromium.executablePath() };
test('seen when', async () => {
  test.setTimeout(900_000);
  const cfg = fs.readFileSync('vite.config.ts', 'utf8');
  fs.writeFileSync('vite.before.config.ts', cfg.replace(/\n\s*postProcess:.*\n/, '\n').replace("path.join(__dirname, 'dist')", "path.join(__dirname, 'dist-before')").replace('build: {', "build: { outDir: 'dist-before',"));
  await Promise.all([run('npx vite build', { env, maxBuffer: 1e8 }), run('npx vite build -c vite.before.config.ts', { env, maxBuffer: 1e8 })]);
  const srv = [spawn('npx', ['vite', 'preview', '--port', '4601', '--strictPort', '--outDir', 'dist-before'], { stdio: 'ignore' }), spawn('npx', ['vite', 'preview', '--port', '4602', '--strictPort', '--outDir', 'dist'], { stdio: 'ignore' })];
  await new Promise((r) => setTimeout(r, 4000));
  const at = { old: 'http://localhost:4601/contact/', new: 'http://localhost:4602/contact/', live: 'https://preqal.org/contact/', liveTemplates: 'https://preqal.org/resources/' };
  const took: Record<string, number[]> = {};
  try {
    for (const engine of ['Safari', 'Chrome'] as const) for (let i = 0; i < (engine === 'Safari' ? 12 : 5); i++) for (const [k, url] of Object.entries(at)) {
      const b = await (engine === 'Chrome' ? chromium : webkit).launch(); const page = await b.newPage({ viewport: { width: 390, height: 844 } });
      await page.addInitScript(() => {
        localStorage.setItem('preqal-analytics-consent', 'denied');
        const w = window as unknown as { __seen: number; __gone: boolean }; w.__seen = -1; w.__gone = false;
        const f = () => { const h = document.querySelector('main h1'); if (!h) { w.__gone = true; w.__seen = -1; return; } let e: Element | null = h, v = 1; while (e) { v *= +getComputedStyle(e).opacity; e = e.parentElement; } if (v < 0.9) w.__seen = -1; else if (w.__seen < 0) w.__seen = performance.now(); };
        setInterval(f, 40);
      });
      await page.goto(url, { waitUntil: 'commit' });
      // Seen, and still seen half a second on (the ready-made page is swapped for the running one).
      const ms = await page.waitForFunction(() => { const w = window as unknown as { __seen: number; __gone: boolean }; return w.__gone && w.__seen > 0 && performance.now() - w.__seen > 500 ? w.__seen : false; }, null, { timeout: 20000, polling: 100 }).then((h) => h.jsonValue(), () => 99999);
      (took[`${engine} ${k}`] ??= []).push(Math.round(Number(ms))); await b.close();
    }
  } finally { srv.forEach((s) => s.kill()); }
  for (const [k, v] of Object.entries(took)) say(`@@note@@${k}: middle ${[...v].sort((a, b) => a - b)[v.length >> 1]}, all ${v.join(' ')}`);
});

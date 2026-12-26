import { test, chromium, webkit, type Browser } from '@playwright/test';
import fs from 'node:fs';
import { exec, spawn } from 'node:child_process';
import { promisify } from 'node:util';
/* TEMPORARY: is the robot box there on every visit, built the old way and the new? Google's own public test key; nothing is ticked or sent. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const run = promisify(exec);
const env = { ...process.env, VITE_SUPABASE_URL: 'https://placeholder.supabase.co', VITE_SUPABASE_ANON_KEY: 'placeholder', VITE_RECAPTCHA_SITE_KEY: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI', PUPPETEER_EXECUTABLE_PATH: chromium.executablePath() };
test('robot box', async () => {
  test.setTimeout(1_200_000);
  const cfg = fs.readFileSync('vite.config.ts', 'utf8');
  const cut = cfg.replace(/\n\s*postProcess:.*\n/, '\n').replace("path.join(__dirname, 'dist')", "path.join(__dirname, 'dist-before')").replace('build: {', "build: { outDir: 'dist-before',");
  fs.writeFileSync('vite.before.config.ts', cut);
  await Promise.all([run('npx vite build', { env, maxBuffer: 1e8 }), run('npx vite build -c vite.before.config.ts', { env, maxBuffer: 1e8 })]);
  for (const d of ['dist-before', 'dist']) { const h = fs.readFileSync(`${d}/contact/index.html`, 'utf8'); say(`@@note@@${d} ${h.length} robot scripts saved in: ${(h.match(/<script[^>]*recaptcha[^>]*>/g) ?? []).length}, app script: ${/assets\/index-/.test(h)}, heading: ${/next chapter|next\s*<em/.test(h) || h.includes('chapter together')}`); }
  const pages = fs.readdirSync('dist').filter((p) => fs.existsSync(`dist/${p}/index.html`));
  say(`@@note@@same otherwise: ${pages.filter((p) => { const f = (d: string) => fs.readFileSync(`${d}/${p}/index.html`, 'utf8').replace(/<script[^>]*recaptcha[^>]*>\s*<\/script>/g, '').length; return Math.abs(f('dist') - f('dist-before')) > 400; }).join() || 'yes'} (${pages.length} pages)`);
  const srv = [spawn('npx', ['vite', 'preview', '--port', '4601', '--strictPort', '--outDir', 'dist-before'], { stdio: 'ignore' }), spawn('npx', ['vite', 'preview', '--port', '4602', '--strictPort', '--outDir', 'dist'], { stdio: 'ignore' })];
  try {
    await new Promise((r) => setTimeout(r, 4000));
    for (const engine of ['Chrome', 'Safari']) {
      const b: Browser = await (engine === 'Chrome' ? chromium : webkit).launch();
      for (const uneven of [false, true]) {
        const n = 48; const tally: Record<string, { missing: number; errors: number; loads: number }> = {}; let next = 0;
        const visit = async () => { for (;;) {
          const i = next++; if (i >= n * 2) return; const which = i % 2 ? 'after' : 'before';
          const ctx = await b.newContext({ viewport: i % 4 < 2 ? { width: 390, height: 844 } : { width: 1440, height: 900 } }); const page = await ctx.newPage();
          const t = (tally[which] ??= { missing: 0, errors: 0, loads: 0 });
          page.on('pageerror', (e) => { if (/Script is not loaded/.test(e.message)) t.errors++; });
          await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
          // Google's answers arriving unevenly, as on a phone network.
          if (uneven) await page.route(/recaptcha\/(api\.js|releases)/, async (route) => { await new Promise((r) => setTimeout(r, Math.random() * 900)); await route.fallback().catch(() => {}); });
          try {
            await page.goto(`http://localhost:${which === 'after' ? 4602 : 4601}/contact/`, { waitUntil: 'domcontentloaded' });
            const ok = await page.locator('main iframe[src*="recaptcha"]').first().waitFor({ state: 'attached', timeout: 9000 }).then(() => true, () => false);
            t.loads++; if (!ok) t.missing++;
          } catch (e) { say(`@@note@@odd ${String(e).slice(0, 100)}`); }
          await ctx.close();
        } };
        await Promise.all(Array.from({ length: 4 }, visit));
        say(`@@note@@${engine} ${uneven ? 'uneven network' : 'plain'} ${JSON.stringify(tally)}`);
      }
      for (const [size, w, h] of [['phone', 390, 844], ['computer', 1440, 900]] as const) {
        const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: size === 'phone' ? 2 : 1 }); const page = await ctx.newPage();
        await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
        await page.goto('http://localhost:4602/contact/', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
        await page.keyboard.press('ArrowDown'); await page.waitForTimeout(2500);
        for (let k = 0; k < 2 && size === 'phone' && !(await page.locator('main iframe[src*="recaptcha"]').first().isVisible()); k++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(2500); }
        out(`${engine}-${size}.png`, await page.screenshot()); await ctx.close();
      }
      await b.close();
    }
  } finally { srv.forEach((s) => s.kill()); }
});

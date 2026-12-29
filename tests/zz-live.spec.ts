import { test, chromium, webkit, type Browser } from '@playwright/test';
/* TEMPORARY: the live site. Is the robot box there on every visit, and does every page load? Nothing is ticked, typed or sent. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const site = 'https://preqal.org'; const quiet = () => { localStorage.setItem('preqal-analytics-consent', 'denied'); };
const box = 'main iframe[src*="recaptcha"]';
const pool = async <T,>(items: T[], k: number, f: (x: T) => Promise<void>) => { const q = [...items]; await Promise.all(Array.from({ length: k }, async () => { while (q.length) await f(q.shift()!); })); };
for (const engine of ['Chrome', 'Safari'] as const) test(`live ${engine}`, async ({ request }) => {
  test.setTimeout(900_000);
  const html = await (await request.get(`${site}/contact/`)).text();
  say(`@@note@@${engine} saved page: ${(html.match(/<script[^>]*recaptcha[^>]*>/g) ?? []).length} robot scripts, app ${html.match(/assets\/index-[\w-]+\.js/)?.[0]}`);
  const b: Browser = await (engine === 'Chrome' ? chromium : webkit).launch(engine === "Android" || (engine as string) === "Chrome" ? {} : { args: [] });
  const t = { direct: { loads: 0, missing: 0, errors: 0 }, menu: { loads: 0, missing: 0, errors: 0 }, reload: { loads: 0, missing: 0, errors: 0 } };
  await pool(Array.from({ length: 32 }, (_, i) => i), 4, async (i) => {
    const way = (['direct', 'direct', 'reload', 'menu'] as const)[i % 4]; const phone = i % 8 < 4;
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 } } : { viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
    page.on('pageerror', (e) => { t[way].errors++; say(`@@note@@${engine} ${way} error ${e.message.slice(0, 120)}`); });
    await page.addInitScript(quiet);
    try {
      if (way === 'menu') { await page.goto(`${site}/resources/`, { waitUntil: 'load' }); await page.waitForTimeout(1200); await page.locator('nav a[href*="contact"]:visible, a[href="/contact"]:visible').first().click(); await page.waitForURL(/contact/); }
      else await page.goto(`${site}/contact/`, { waitUntil: 'domcontentloaded' });
      const seen = () => page.locator(box).first().waitFor({ state: 'attached', timeout: 12000 }).then(() => true, () => false);
      let ok = await seen(); if (way === 'reload') { await page.reload({ waitUntil: 'domcontentloaded' }); ok = await seen() && ok; }
      t[way].loads++; if (!ok) t[way].missing++;
    } catch (e) { say(`@@note@@${engine} ${way} odd ${String(e).slice(0, 160)}`); }
    await ctx.close();
  });
  say(`@@note@@${engine} box ${JSON.stringify(t)}`);
  const map = await (await request.get(`${site}/sitemap.xml`)).text(); const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const bad: string[] = []; let good = 0;
  await pool(urls.flatMap((u) => ['phone', 'computer'].map((s) => [u, s] as const)), 4, async ([u, s]) => {
    const ctx = await b.newContext(s === 'phone' ? { viewport: { width: 390, height: 844 } } : { viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message.slice(0, 80))); await page.addInitScript(quiet);
    try { const r = await page.goto(u, { waitUntil: 'load', timeout: 45000 }); await page.waitForTimeout(1200); const n = (await page.locator('main').first().innerText()).trim().length;
      if (r!.status() !== 200 || n < 60 || errs.length) bad.push(`${u} ${s} ${r!.status()} ${n} ${errs}`); else good++; } catch (e) { bad.push(`${u} ${s} ${String(e).slice(0, 90)}`); }
    await ctx.close();
  });
  say(`@@note@@${engine} pages: ${urls.length} addresses, ${good} loads fine, ${bad.length} not: ${bad.join(' | ')}`);
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); await page.addInitScript(quiet);
  await page.goto(`${site}/contact/`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(3500);
  out(`live-${engine}.png`, await page.screenshot()); await b.close();
});

import { test, type Page } from '@playwright/test';
import { routeMeta } from '../scripts/route-meta.mjs';
/* TEMPORARY: the live site and this copy, side by side. Not for master. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const send = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const ALL = [...Object.keys(routeMeta), '/nope', '/ace'].map((r) => (r.endsWith('/') ? r : `${r}/`)).filter((r, i, a) => a.indexOf(r) === i).sort();
test.describe.configure({ mode: 'parallel', retries: 0 });
for (const [size, w, h] of [['phone', 390, 844], ['computer', 1440, 900]] as const) for (const g of [0, 1, 2, 3]) for (const [when, root] of [['before', 'https://preqal.org'], ['after', 'http://localhost:3000']] as const) test(`${when} ${size} ${g}`, async ({ browser }) => {
  test.setTimeout(400000);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
  await ctx.route(/metricool|google-analytics|googletagmanager|supabase\.co|emailjs\.com|facebook\.com|facebook\.net/, (r) => r.abort());
  for (const p of ALL.filter((_, i) => i % 4 === g)) {
    const page: Page = await ctx.newPage(); page.on('pageerror', (e) => say(`@@note@@pageerror ${when} ${size} ${p} ${e.message.slice(0, 160)}`));
    await page.goto(root + p, { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(900);
    const n = await page.locator('.deck-slide').count(); const name = `${when}${p.replace(/\W+/g, '-')}${size}`;
    if (n) for (let i = 0; i < n; i++) { if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1700); } send(`${name}-${i}.jpg`, await page.screenshot({ type: 'jpeg', quality: 70 })); }
    else { const all = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < all; y += h * 0.8) { await page.evaluate((k) => window.scrollTo(0, k), y); await page.waitForTimeout(110); } await page.waitForTimeout(400); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300); send(`${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 60, fullPage: true })); }
    say(`@@note@@${when} ${size} ${p} slides=${n} high=${await page.evaluate(() => document.documentElement.scrollHeight)} wide=${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)}`);
    await page.close();
  }
});

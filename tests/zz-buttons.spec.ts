import { test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { routeMeta } from '../scripts/route-meta.mjs';
import { measure } from './zz-measure';
/* TEMPORARY: measures every button on every page. Not for master. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const send = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const ALL = [...Object.keys(routeMeta), '/nope', '/ace', '/tools/mdst'].map((r) => (r.endsWith('/') ? r : `${r}/`)).filter((r, i, a) => a.indexOf(r) === i).sort();
const HTML = ['/client-onboarding.html', '/employee-onboarding.html', '/admin-dashboard.html'];
const SIZES = [['phone', 390, 844], ['computer', 1440, 900]] as const;
const rows: any[] = [];
const go = async (page: Page, p: string) => { await page.goto(B + p, { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(1200); };
const ctxFor = async (browser: any, w: number, h: number, consent = true) => { const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700 }); if (consent) await c.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied')); await c.route(/metricool|google-analytics|googletagmanager|supabase\.co|emailjs\.com|facebook\.com|facebook\.net/, (r: any) => r.abort()); return c; };
const take = async (page: Page, size: string, p: string, state: string, root: string) => { const got = await page.evaluate(measure, root).catch((e) => { say(`@@note@@FAILED ${size} ${p} ${state} ${e.message.slice(0, 200)}`); return []; }); for (const g of got as any[]) rows.push({ size, p, state, ...g }); };
test.afterAll(() => { if (rows.length) send(`rows-${process.env.TEST_PARALLEL_INDEX}-${Date.now()}.json.gz`, gzipSync(JSON.stringify(rows))); });
test.describe.configure({ mode: 'parallel', retries: 0 });
for (const [size, w, h] of SIZES) {
  for (const g of [0, 1, 2]) test(`pages ${size} ${g}`, async ({ browser }) => {
    test.setTimeout(900000);
    const ctx = await ctxFor(browser, w, h);
    for (const p of [...ALL, ...HTML].filter((_, i) => i % 3 === g)) {
      const page = await ctx.newPage(); await go(page, p);
      const n = await page.locator('.deck-slide').count();
      if (n) { await take(page, size, p, 'bars', 'header, nav[aria-label="Primary"], nav[aria-label="The five phases"]'); for (let i = 0; i < n; i++) { if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1900); } await take(page, size, p, `slide ${i + 1}`, '.deck-slide[aria-hidden="false"]'); if (i === 2) await take(page, size, p, 'rail', 'nav[aria-label="The five phases"]'); } }
      else { const all = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < all; y += h * 0.8) { await page.evaluate((k) => window.scrollTo(0, k), y); await page.waitForTimeout(140); } await page.waitForTimeout(600); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400); await take(page, size, p, '', 'body'); }
      say(`@@note@@measured ${size} ${p} slides=${n} rows=${rows.length}`); await page.close();
    }
  });
  const T: [string, boolean, (page: Page) => Promise<void>][] = [
    ['bars', false, async (page) => {
      await go(page, '/'); await page.getByRole('dialog', { name: 'Cookie consent' }).waitFor(); await page.waitForTimeout(900); await take(page, size, '/', 'cookie notice', '[aria-label="Cookie consent"]'); await page.getByRole('button', { name: 'Decline' }).click(); await page.waitForTimeout(700);
      await page.getByRole('button', { name: 'Search the site' }).click(); await page.waitForTimeout(900); await take(page, size, '/', 'search open', '[role=dialog]'); await page.getByRole('searchbox').fill('zzzz'); await page.waitForTimeout(400); await take(page, size, '/', 'search, nothing found', '[role=dialog]'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await page.locator('header button:visible', { hasText: 'WhatsApp Us' }).click(); await page.waitForTimeout(1200); await take(page, size, '/', 'WhatsApp box', '[role=dialog]'); } ],
    ['to top', true, async (page) => { await go(page, '/guides/iso-9001-cost-guyana/'); for (let i = 0; i < 9; i++) { await page.evaluate(() => window.scrollBy(0, 400)); await page.waitForTimeout(120); } await page.evaluate(() => window.scrollBy(0, -200)); await page.waitForTimeout(900); say(`@@note@@to top there: ${await page.getByRole('button', { name: 'Back to top' }).count()}`); await page.evaluate(() => { const b = document.querySelector('body [aria-label="Back to top"].fixed'); b?.parentElement?.setAttribute('data-zz', ''); }); await take(page, size, '/guides/iso-9001-cost-guyana/', 'scrolled up', '[data-zz]'); } ],
    ['assessment', true, async (page) => { await go(page, '/business-growth-assessment/'); const b = page.locator('[aria-controls="bga-modal"]').first(); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(800); await take(page, size, '/business-growth-assessment/', 'form open', '#bga-modal'); } ],
    ['staff form', true, async (page) => { await go(page, '/employee-onboarding.html'); await page.evaluate(() => { for (const i of ['error-screen', 'success-screen']) document.getElementById(i)!.style.display = 'none'; document.getElementById('form-screen')!.style.display = 'block'; (window as any).addObQual?.(); }); await page.waitForTimeout(500); await take(page, size, '/employee-onboarding.html', 'form shown', '#form-screen'); await page.evaluate(() => { document.getElementById('form-screen')!.style.display = 'none'; document.getElementById('success-screen')!.style.display = 'flex'; }); await take(page, size, '/employee-onboarding.html', 'thank you', '#success-screen'); } ],
    ['ace', true, async (page) => { await go(page, '/ace/'); await page.getByRole('button', { name: 'More info' }).first().click(); await page.waitForTimeout(900); await take(page, size, '/ace/', 'episode open', '[role=dialog]'); } ],
  ];
  for (const [n, ok, f] of T) test(`opened ${size} ${n}`, async ({ browser }) => { test.setTimeout(60000); const page = await (await ctxFor(browser, w, h, ok)).newPage(); page.setDefaultTimeout(8000); await f(page); });
}

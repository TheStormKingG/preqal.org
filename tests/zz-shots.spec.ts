import { test, type Page } from '@playwright/test';
/* TEMPORARY: pictures and a hover audit. Not for master. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const SIZES = [['phone', 390, 844, 2], ['computer', 1440, 900, 1]] as const;
const go = async (page: Page, p: string) => { await page.goto(B + p, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500); };
const shot = async (page: Page, n: string, o = {}) => out(`${n}.jpg`, await page.screenshot({ type: 'jpeg', quality: 78, ...o }));
for (const [size, w, h, d] of SIZES) {
  test(`pictures ${size}`, async ({ browser }) => {
    test.setTimeout(400000);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: w < 700, isMobile: w < 700 });
    await ctx.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => say(`@@note@@pageerror ${size} ${e.message}`));
    await go(page, '/');
    await shot(page, `home-${size}`);
    await page.getByRole('button', { name: 'Search the site' }).click(); await page.waitForTimeout(900);
    await shot(page, `search-empty-${size}`);
    for (const q of ['iso price', 'fire', 'zzz', 'template']) { await page.getByRole('searchbox').fill(q); await page.waitForTimeout(300); await shot(page, `search-${q.replace(' ', '-')}-${size}`); }
    await page.keyboard.press('Escape');
    await page.keyboard.press('End'); await page.waitForTimeout(1900); await shot(page, `home-last-${size}`);
    for (const [n, p] of [['guide', '/guides/iso-9001-cost-guyana/'], ['post', '/blog/how-long-iso-9001-certification-takes/'], ['service', '/services/risk-scan/']] as const) {
      await go(page, p); await shot(page, `${n}-top-${size}`);
      await page.locator('.faq-answer').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(1000);
      await page.evaluate(() => { const f = document.querySelector('.faq-answer')!.closest('.flex-col')!; window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 170); }); await page.waitForTimeout(1200);
      await shot(page, `${n}-faq-${size}`);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(1200); await shot(page, `${n}-foot-${size}`);
    }
    await go(page, '/contact/');
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1600);
    if (w < 700) { await page.keyboard.press('ArrowDown'); }
    const box = page.locator('[data-deck-scrollable="true"]').first();
    if (w < 700) { await go(page, '/contact/'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1600); await box.evaluate((e) => { e.scrollTop = e.scrollHeight; }); await page.waitForTimeout(500); }
    await page.getByRole('button', { name: /Send Message/ }).click(); await page.waitForTimeout(900);
    await shot(page, `contact-errors-a-${size}`);
    if (w < 700) { await box.evaluate((e) => { e.scrollTop = e.scrollHeight; }); await page.waitForTimeout(600); await shot(page, `contact-errors-b-${size}`); }
    await page.goto(`${B}/admin-dashboard.html`); await page.locator('#login-password').waitFor({ state: 'visible', timeout: 9000 }).catch(() => {});
    await page.locator('#login-password').fill('example-only'); await page.locator('#login-show').click(); await shot(page, `dashboard-${size}`);
  });
}
const PAGES = ['/', '/resources/', '/contact/', '/blog/', '/blog/gys-901-or-iso-9001/', '/guides/', '/guides/guyana-development-bank-loan/', '/services/', '/services/risk-scan/', '/business-growth-assessment/', '/preqal-not-prequel/', '/privacy-policy/', '/nope/', '/ace/'];
for (const g of [0, 1, 2]) test(`hover audit ${g}`, async ({ browser }) => {
  test.setTimeout(600000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
  const page = await ctx.newPage();
  for (const p of PAGES.filter((_, i) => i % 3 === g)) {
    await go(page, p);
    const decks = await page.locator('.deck-slide').count(); const none: string[] = [];
    for (let s = 0; s < Math.max(1, decks); s++) {
      if (s) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1700); }
      const els = await page.locator(decks ? '.deck-slide[aria-hidden="false"] :is(a[href],button)' + (s ? '' : ', header :is(a[href],button)') : ':is(header,main,footer) :is(a[href],button)').elementHandles();
      for (const el of (s || decks ? els : els.filter((_, i) => i < 45))) {
        const look = () => el.evaluate((e) => { const all = [e, ...(e.parentElement ? [e.parentElement] : []), ...e.querySelectorAll('*')] as Element[]; return JSON.stringify(all.map((x) => { const c = getComputedStyle(x); return [c.color, c.backgroundColor, c.boxShadow, c.transform, c.translate, c.scale, c.filter, c.borderColor, c.opacity, c.clipPath, c.textDecorationLine, c.backgroundImage]; })); });
        try {
          await el.scrollIntoViewIfNeeded({ timeout: 400 }); await page.mouse.move(2, 450); await page.waitForTimeout(170);
          const a = await look(); await el.hover({ timeout: 400 }); await page.waitForTimeout(p === '/ace/' ? 700 : 230); const b = await look();
          const cur = await el.evaluate((e) => getComputedStyle(e).cursor);
          if (a === b || cur !== 'pointer') none.push(`${await el.evaluate((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 40))} [${a === b ? 'still' : ''} ${cur}]`);
        } catch { /* covered or gone */ }
      }
    }
    say(`@@note@@hover ${p} ${JSON.stringify([...new Set(none)])}`);
  }
});
test('paper', async ({ browser }) => {
  test.setTimeout(200000);
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  for (const [n, p] of [['guide', '/guides/guyana-development-bank-loan/'], ['post', '/blog/how-the-iso-9001-audit-fee-is-set/'], ['service', '/services/risk-scan/'], ['templates', '/resources/'], ['home', '/']] as const) { await go(page, p); out(`paper-${n}.pdf`, await page.pdf({ format: 'Letter', printBackground: false })); }
});

import { routeMeta } from '../scripts/route-meta.mjs';
const ALL = [...Object.keys(routeMeta), '/nope', '/ace'].map((r) => (r.endsWith('/') ? r : `${r}/`)).filter((r, i, a) => a.indexOf(r) === i).sort();
for (const [size, w, h] of [['phone', 390, 844], ['computer', 1440, 900]] as const) for (const g of [0, 1]) test(`sweep ${size} ${g}`, async ({ browser }) => {
  test.setTimeout(600000);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700 });
  await ctx.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
  for (const p of ALL.filter((_, i) => i % 2 === g)) {
    const page = await ctx.newPage(); const bad: string[] = [];
    page.on('pageerror', (e) => bad.push(e.message)); page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(B)) bad.push(`${r.status()} ${r.url()}`); });
    await go(page, p);
    const n = await page.locator('.deck-slide').count(); const name = `sweep${p.replace(/\W+/g, '-')}${size}`;
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (n) for (let i = 0; i < n; i++) { if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1900); } await shot(page, `${name}-${i}`, { quality: 60 }); }
    else {
      const all = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < all; y += h * 0.8) { await page.evaluate((k) => window.scrollTo(0, k), y); await page.waitForTimeout(160); }
      await page.waitForTimeout(600); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500);
      await shot(page, name, { fullPage: true, quality: 55 });
    }
    const lost = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.currentSrc).map((i) => i.currentSrc));
    say(`@@note@@sweep ${size} ${p} slides=${n} wide=${await wide()} bad=${JSON.stringify(bad)} lost=${JSON.stringify(lost)}`);
    await page.close();
  }
});

import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
/* TEMPORARY: the live site after the release. Not for master. */
const B = 'https://preqal.org';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
for (const [w, h] of [[1440, 900], [390, 844]] as const) test(`live pages ${w}`, async ({ browser }) => {
  test.setTimeout(120000);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); } catch { /* none */ } });
  const page = await ctx.newPage(); const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(e.message)); page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(B)) bad.push(`${r.status()} ${r.url()}`); });
  for (const p of ['resources', 'contact']) {
    await page.goto(`${B}/${p}/?v=${Date.now()}`, { waitUntil: 'load' }); await page.waitForSelector('[data-deck]'); await page.waitForTimeout(2500);
    const n = await page.locator('.deck-slide').count();
    for (let i = 0; i < n; i++) {
      if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1900); }
      const m = await page.evaluate((k) => { const s = document.querySelectorAll('.deck-slide')[k]; return { label: s.getAttribute('aria-label'), cards: [...s.querySelectorAll('[data-template-card]')].map((c) => { const im = c.querySelector('img')!; const q = c.getBoundingClientRect(); return [c.querySelector('h2')!.textContent, im.currentSrc.split('/').pop(), im.naturalWidth > 0, `${Math.round(q.width)}x${Math.round(q.height)}`, /[\d.]+ (KB|MB)/.exec(c.textContent ?? '')?.[0]]; }), tilt: s.querySelectorAll('[data-tilt-card]').length, zip: /one ZIP[^.]*\./.exec(s.textContent ?? '')?.[0] }; }, i);
      say(`@@note@@live ${w} ${p} ${i} ${JSON.stringify(m)}`);
      if (m.tilt && w > 1000) { const c = page.locator('.deck-slide').nth(i).locator('[data-tilt-card]'); const q = (await c.boundingBox())!; await page.mouse.move(q.x + q.width * 0.2, q.y + q.height * 0.8, { steps: 8 }); await page.waitForTimeout(1000); say(`@@note@@hover ${await c.evaluate((e) => (e as HTMLElement).style.transform)}`); out(`live-${p}-${w}-${i}.jpg`, await page.screenshot({ type: 'jpeg', quality: 80 })); await page.mouse.move(3, 450); await page.waitForTimeout(700); }
      else if (m.cards.length) out(`live-${p}-${w}-${i}.jpg`, await page.screenshot({ type: 'jpeg', quality: 80 }));
    }
  }
  say(`@@note@@errors ${JSON.stringify(bad)}`);
});
test('live downloads are the committed files', async ({ request }) => {
  const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
  for (const f of [...fs.readdirSync('public/templates').map((x) => `templates/${x}`), 'premium-templates.zip', 'YOUR-Premium Templates.zip']) {
    const r = await request.get(`${B}/${f.split('/').map(encodeURIComponent).join('/')}?v=${Date.now()}`); const b = await r.body();
    const same = sha(b) === sha(fs.readFileSync(`public/${f}`));
    say(`@@note@@file ${f} ${r.status()} ${b.length} same=${same} ${sha(b).slice(0, 12)}`); expect(same, f).toBe(true);
  }
  // As a visitor gets it, with no query: the cached copy.
  for (const f of ['templates/YOUR-PRO-01-IMS%20Document%20Control%20Procedure.docx', 'premium-templates.zip']) { const b = await (await request.get(`${B}/${f}`)).body(); say(`@@note@@plain ${f} ${b.length}`); }
});

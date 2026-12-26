import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
/* TEMPORARY: final pictures and preview check, printed to the log. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const OLD = "@import url('https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400..900;1,400..900&display=swap'); :root{--font-sans:'Inter',sans-serif !important} section:has(>[data-hero-glow]){overflow:hidden !important} [data-hero-glow]{background:radial-gradient(circle, rgba(245,158,11,0.07) 0%, transparent 70%) !important}";
const go = async (page: Page, path: string, old = false) => {
  await page.goto(B + path, { waitUntil: 'networkidle' });
  if (old) await page.addStyleTag({ content: OLD });
  const d = page.getByRole('button', { name: /Decline/i });
  await d.click({ timeout: 2500 }).catch(() => {});
  await d.waitFor({ state: 'detached', timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1600);
};
const png = async (page: Page, name: string) => out(name, await sharp(await page.screenshot()).png({ compressionLevel: 9, palette: true, quality: 92 }).toBuffer());
for (const old of [true, false]) {
  const k = old ? 'a' : 'b';
  test.only(`stills ${k}`, async ({ browser }) => {
    test.setTimeout(170_000);
    const c = await (await browser.newContext({ viewport: { width: 1440, height: 813 } })).newPage();
    for (const p of ['/resources/', '/', '/blog/']) { await go(c, p, old); await png(c, `C${p.replace(/\//g, '') || 'home'}-${k}.png`); }
    const m = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
    for (const p of ['/resources/', '/blog/', '/']) { await go(m, p, old); await png(m, `M${p.replace(/\//g, '') || 'home'}-${k}.png`); }
    for (let i = 0; i < 3; i++) { await m.keyboard.press('ArrowDown'); await m.waitForTimeout(1900); }
    await png(m, `Mphase3-${k}.png`);
  });
}
test.only('pull pictures', async ({ browser }) => {
  test.setTimeout(100_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await go(page, '/');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 220, y: 200, id: 1 }] });
  for (const dy of [20, 40, 70]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220, y: 200 + dy, id: 1 }] });
  await page.waitForTimeout(200); await png(page, 'pull-half.png');
  for (const dy of [100, 130, 140]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220, y: 200 + dy, id: 1 }] });
  await page.waitForTimeout(200); await png(page, 'pull-full.png');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220, y: 205, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});
test.only('buttons', async ({ page }) => {
  test.setTimeout(200_000);
  for (const w of [320, 360, 375, 390, 412, 430]) {
    await page.setViewportSize({ width: w, height: w < 370 ? 640 : 800 });
    for (const p of ['/', ...['business-plan', 'risk-scan', 'systems-builder', 'certified-care', 'export-ready', 'qhse-control'].map((s) => `/services/${s}/`), '/business-growth-assessment/']) {
      await page.goto(B + p, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const r = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('main a, main button')).map((el) => {
        const g = document.createRange(); g.selectNodeContents(el); const h = Math.round(el.offsetHeight);
        const next = el.closest('.flex-wrap')?.children; const split = next && next.length === 2 && el.textContent?.includes('Learn more') ? (next[1] as HTMLElement).offsetTop > (next[0] as HTMLElement).offsetTop + 20 : false;
        return { t: (el.textContent ?? '').trim().slice(0, 26), h, split, wa: (el as HTMLAnchorElement).href?.includes('wa.me') };
      }).filter((b) => (b.wa && b.h > 58) || b.split));
      if (r.length) say(`@@btn@@${w} ${p} ${JSON.stringify(r)}`);
    }
  }
  say('@@btn@@done');
});
test.only('private preview', async ({ browser }) => {
  test.setTimeout(120_000);
  const { execSync } = await import('node:child_process');
  const { createHash } = await import('node:crypto');
  const http = await import('node:http');
  execSync('PREVIEW_OUT=zz-dist npx vite build -c zz/preview.config.mjs && python3 zz/post.py zz-dist', { stdio: 'pipe' });
  for (const f of ['app.js', 'index.css']) say(`@@preview-sha@@${f} ${createHash('sha256').update(fs.readFileSync(`zz-dist/${f}`)).digest('hex')}`);
  const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', avif: 'image/avif', webp: 'image/webp', svg: 'image/svg+xml', png: 'image/png' };
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url || '/').split('?')[0]);
    if (p === '/frame') { r.setHeader('content-type', 'text/html'); return r.end('<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="/x/y/" sandbox="allow-scripts allow-same-origin allow-forms" style="border:0;width:100vw;height:100vh"></iframe>'); }
    const f = `zz-dist/${p.replace(/^\/x\/y\//, '') || 'index.html'}`;
    if (!p.startsWith('/x/y/') || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', types[f.split('.').pop()!] ?? 'application/octet-stream');
    r.setHeader('content-security-policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'");
    r.end(fs.readFileSync(f));
  }).listen(4599);
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
    page.on('pageerror', (e) => say(`@@preview-error@@${e.message.slice(0, 200)}`));
    await page.goto('http://localhost:4599/frame', { waitUntil: 'networkidle' });
    const fr = page.frames()[1];
    await fr.getByRole('button', { name: /Decline/i }).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const pull = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 220, y: 200, id: 1 }] }); for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220, y: 200 + i * 18, id: 1 }] }); await page.waitForTimeout(40); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    for (const where of ['home', 'templates']) {
      if (where === 'templates') { await fr.locator('body').press('ArrowRight'); await page.waitForTimeout(1800); await fr.locator('body').press('ArrowRight'); await page.waitForTimeout(1800); }
      await fr.evaluate(() => document.querySelector('main')!.setAttribute('data-old', '1'));
      await pull(); await page.waitForTimeout(3000);
      say(`@@preview@@${where} refreshed=${await fr.evaluate(() => !document.querySelector('main[data-old]') && !!document.querySelector('main h1'))} h1=${await fr.evaluate(() => document.querySelector('main h1')?.textContent)}`);
      await png(page, `preview-${where}.png`);
    }
  } finally { srv.close(); }
});

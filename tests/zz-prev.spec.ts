import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
/* TEMPORARY: final pictures and preview check, printed to the log. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const png = async (page: Page, name: string) => out(name, await sharp(await page.screenshot()).png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer());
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
    for (const where of ['home', 'templates', 'journal']) {
      if (where === 'journal') { await fr.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Journal' }).click(); await page.waitForTimeout(2500); }
      if (where === 'templates') { await fr.locator('body').press('ArrowRight'); await page.waitForTimeout(1800); await fr.locator('body').press('ArrowRight'); await page.waitForTimeout(1800); }
      await fr.evaluate(() => document.querySelector('.page-transition')!.setAttribute('data-old', '1'));
      await page.evaluate(() => 0);
      await fr.evaluate(() => { const w = window as unknown as { __g: number[] }; w.__g = []; const look = () => { const m = document.getElementById('main'); if (m) w.__g.push(Math.round(parseFloat(m.style.translate.split(' ')[1] ?? '0'))); if (w.__g.length < 400) requestAnimationFrame(look); }; look(); });
      await pull(); await page.waitForTimeout(700); await png(page, `preview-${where}-line.png`); await page.waitForTimeout(3500);
      say(`@@preview@@${where} refreshed=${await fr.evaluate(() => !document.querySelector('.page-transition[data-old]') && !!document.querySelector('main h1'))} h1=${await fr.evaluate(() => document.querySelector('main h1')?.textContent)}`);
      say(`@@preview@@gaps ${(await fr.evaluate(() => (window as unknown as { __g: number[] }).__g)).filter((v, i, l) => v !== l[i - 1]).join(' ')}`);
      await png(page, `preview-${where}.png`);
    }
  } finally { srv.close(); }
});

import { test } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';

/* TEMPORARY: pictures and recordings for review, printed to the log. */
const out = (name: string, b: Buffer) => {
  const s = b.toString('base64');
  for (let i = 0, n = 0; i < s.length; i += 6000, n++) process.stdout.write(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}\n`);
};
for (const size of [{ n: 'computer', w: 1280, h: 800 }, { n: 'phone', w: 390, h: 844 }]) {
  test.only(`film ${size.n}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, recordVideo: { dir: `ev-${size.n}`, size: { width: size.w, height: size.h } } });
    await ctx.addInitScript(() => { try { localStorage.setItem('x', '1'); } catch { /* none */ } });
    const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Decline/i }).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(1200);
    for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1300); }
    process.stdout.write(`@@cut-${size.n}@@${(Date.now() - t0) / 1000}\n`);
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp']) { await page.keyboard.press(k); await page.waitForTimeout(2000); }
    const nav = page.getByRole('navigation', { name: size.n === 'phone' ? 'Primary' : 'Main' });
    await nav.getByRole('link', { name: 'Templates' }).click(); await page.waitForTimeout(2300);
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowDown']) { await page.keyboard.press(k); await page.waitForTimeout(2100); }
    await ctx.close();
    out(`film-${size.n}.webm`, fs.readFileSync(`ev-${size.n}/${fs.readdirSync(`ev-${size.n}`)[0]}`));
  });
  test.only(`stills ${size.n}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: size.w, height: size.h });
    await page.clock.install();
    const shot = async (name: string) => out(`${size.n}-${name}.jpg`, await sharp(await page.screenshot()).resize({ width: size.n === 'phone' ? 260 : 640 }).jpeg({ quality: 62 }).toBuffer());
    let n = 0;
    for (const path of ['/', '/resources', '/contact']) {
      await page.goto('http://localhost:3000' + path, { waitUntil: 'networkidle' });
      await page.clock.runFor(3000);
      await page.getByRole('button', { name: /Decline/i }).click({ timeout: 1500 }).catch(() => {});
      await page.clock.runFor(1500);
      const count = await page.locator('main section.deck-slide').count();
      for (let i = 1; i < count; i++) {
        const id = `${String(++n).padStart(2, '0')}${path.replace('/', '-')}-${i + 1}`;
        await page.keyboard.press('ArrowDown'); await page.waitForTimeout(120);
        await page.clock.runFor(260); await shot(`${id}-a`);
        await page.clock.runFor(290); await shot(`${id}-b`);
        await page.clock.runFor(2000); await page.waitForTimeout(600); await shot(`${id}-c`);
      }
    }
  });
}

test.only('private preview build works in a sandboxed frame', async ({ browser }) => {
  test.setTimeout(120_000);
  const { execSync } = await import('node:child_process');
  const { createHash } = await import('node:crypto');
  const http = await import('node:http');
  execSync('PREVIEW_OUT=zz-dist npx vite build -c zz/preview.config.mjs && python3 zz/post.py zz-dist', { stdio: 'pipe' });
  process.stdout.write(`@@preview-sha@@${createHash('sha256').update(fs.readFileSync('zz-dist/app.js')).digest('hex')}\n`);
  const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', avif: 'image/avif', webp: 'image/webp', svg: 'image/svg+xml', png: 'image/png' };
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent((q.url || '/').split('?')[0]);
    if (p === '/frame') { r.setHeader('content-type', 'text/html'); return r.end('<body style="margin:0"><iframe src="/x/y/" sandbox="allow-scripts allow-same-origin allow-forms" style="border:0;width:100vw;height:100vh"></iframe>'); }
    const f = `zz-dist/${p.replace(/^\/x\/y\//, '') || 'index.html'}`;
    if (!p.startsWith('/x/y/') || !fs.existsSync(f)) { process.stdout.write(`@@preview-404@@${p}\n`); r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', types[f.split('.').pop()!] ?? 'application/octet-stream');
    r.setHeader('content-security-policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'");
    r.end(fs.readFileSync(f));
  }).listen(4599);
  try {
    for (const [n, w, h] of [['pv-computer', 1280, 800], ['pv-phone', 390, 844]] as const) {
      const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
      page.on('pageerror', (e) => process.stdout.write(`@@preview-error@@${e.message.slice(0, 200)}\n`));
      await page.goto('http://localhost:4599/frame', { waitUntil: 'networkidle' });
      const fr = page.frames()[1];
      const shot = async (s: string) => out(`${n}-${s}.jpg`, await sharp(await page.screenshot()).resize({ width: w > 500 ? 640 : 260 }).jpeg({ quality: 62 }).toBuffer());
      await fr.getByRole('button', { name: /Decline/i }).click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(1200); await shot('1-home');
      await fr.locator('body').press('ArrowDown'); await page.waitForTimeout(1500); await shot('2-phase1');
      for (const k of ['3', '4', '5']) {
        await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1900); await shot(`${k}-right`);
        await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1700); await shot(`${k}-down`);
      }
      const seen = fr.evaluate(() => new Promise<boolean>((ok) => {
        let grey = false; const t0 = performance.now();
        const go = () => { if (/grayscale\(1/.test((document.querySelector('[data-colour-ripple]') as HTMLElement).style.backdropFilter)) grey = true; if (performance.now() - t0 < 1500) requestAnimationFrame(go); else ok(grey && (document.querySelector('[data-colour-ripple]') as HTMLElement).style.display === 'none'); };
        go();
      }));
      await page.keyboard.press('ArrowLeft');
      process.stdout.write(`@@preview-grey@@${n} ${await seen}\n`);
    }
  } finally { srv.close(); }
});

for (const [n, w, h] of [['computer', 1440, 900], ['phone', 390, 844]] as const) {
  test.only(`assessment page with its settings, ${n}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    for (const to of ['/business-growth-assessment/', '/', '/business-growth-assessment/']) {
      const r = await page.evaluate((path) => new Promise<string>((ok) => {
        const t0 = performance.now(); let g = 0, o = 0;
        window.history.pushState({}, '', path); window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
        const go = () => {
          const s = (document.querySelector('[data-colour-ripple]') as HTMLElement).style; const t = performance.now() - t0;
          if (!g && /grayscale\(1/.test(s.backdropFilter)) g = t;
          if (g && !o && /transparent/.test(s.maskImage)) o = t;
          if (o && s.display === 'none') return ok(`grey ${g | 0} opens ${o | 0} back ${t | 0} h1=${document.querySelector('main h1')?.textContent?.slice(0, 40)}`);
          if (t > 3500) return ok(`TIMEOUT ${g} ${o}`);
          requestAnimationFrame(go);
        }; go();
      }), to);
      process.stdout.write(`@@assess@@${n} ${to} ${r}\n`);
      await page.waitForTimeout(500);
    }
  });
}

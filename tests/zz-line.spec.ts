import { test, chromium, webkit, type Page } from '@playwright/test';
import sharp from 'sharp';
/* TEMPORARY: what is really drawn of the thin line, frame by frame while it runs. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const OLD = '[data-pull-grey]>*{bottom:auto!important;top:-29.5px!important;height:30px!important;border-bottom-width:1.5px!important}';
/** Orange in each row by the line, 0 to 1, and the weakest place along it. */
async function drawn(shot: Buffer, from: number, to: number) {
  const { data, info } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info; const o = (x: number, y: number) => { const i = (y * W + x) * 3; return Math.max(0, (data[i] - data[i + 2]) / 244); };
  // Like the line's own colour, not just warm.
  const like = (x: number, y: number) => { const i = (y * W + x) * 3; return Math.max(0, 1 - (Math.abs(data[i] - 246) + Math.abs(data[i + 1] - 119) + Math.abs(data[i + 2] - 2)) / 380); };
  const a = Math.max(0, Math.round(from)); const z = Math.min(H - 1, Math.round(to));
  let best = -1; let row = a; const rows: Record<number, number> = {};
  for (let y = a; y <= z; y++) { let s = 0; for (let x = 0; x < W; x++) s += like(x, y); rows[y] = s / W; if (rows[y] > best) { best = rows[y]; row = y; } }
  const prof = []; for (let y = row - 3; y <= row + 3; y++) { if (y < 0 || y >= H) { prof.push(-1); continue; } let s = 0; for (let x = 0; x < W; x++) s += o(x, y); prof.push(+(s / W).toFixed(2)); }
  const cols: number[] = []; for (let x = 0; x < W; x++) cols.push(Math.max(...[-1, 0, 1].map((d) => (row + d < 0 || row + d >= H ? 0 : o(x, row + d)))));
  cols.sort((p, q) => p - q);
  return { row, prof, weak: +cols[Math.floor(W * 0.002)].toFixed(2), mid: +cols[W >> 1].toFixed(2), W, H };
}
const pull = (page: Page, kind: string) => page.evaluate(async (k) => {
  const el = document.elementFromPoint(200, 200) || document.body;
  const f = (t: string, y: number) => { let e: Event; if (k === 'touch') { e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); } else e = new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[t]}`, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: y }); el.dispatchEvent(e); };
  f('start', 200); for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 35)); f('move', 200 + i * 24); } f('end', 440);
}, kind);
for (const engine of ['Android', 'Apple']) for (const [size, w, h, dpr] of [['phone3', 390, 844, 3], ['phone2.6', 412, 846, 2.625], ['phone2', 390, 844, 2], ['computer2', 1440, 900, 2], ['computer1', 1440, 900, 1]] as const) {
  if (engine === 'Apple' && dpr === 2.625) continue;
  test(`${engine} ${size}`, async () => {
    test.setTimeout(400_000);
    // The browser's own dots per pixel, not an emulated one: borders are cut to whole dots from the real figure.
    const b = await (engine === 'Android' ? chromium.launch({ args: [`--force-device-scale-factor=${dpr}`, `--window-size=${w},${h}`, '--hide-scrollbars'] }) : webkit.launch());
    try {
      const ctx = await b.newContext(engine === 'Android' ? { viewport: null, deviceScaleFactor: undefined, hasTouch: true } : { viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: size.startsWith('phone') });
      const page = await ctx.newPage();
      await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
      await page.route((u) => u.origin === B, async (route) => { if (route.request().resourceType() === 'fetch' && route.request().url().endsWith('/')) await new Promise((r) => setTimeout(r, 11000)); await route.fallback().catch(() => {}); });
      for (const path of ['/', '/blog/', '/services/']) for (const old of path === '/services/' ? [false] : [false, true]) {
        const id = `${engine}-${size}-${path.replace(/\//g, '') || 'home'}-${old ? 'old' : 'new'}`;
        await page.goto(B + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
        if (old) await page.addStyleTag({ content: OLD });
        for (const kind of ['pointer', 'touch']) { await pull(page, kind); await page.waitForTimeout(500); if (await page.evaluate(() => getComputedStyle(document.querySelector('[data-pull-grey]')!).display !== 'none')) break; }
        const where = () => page.evaluate(() => { const l = document.querySelector('[data-pull-grey]')!.firstElementChild!; const r = l.getBoundingClientRect(); return [r.bottom, getComputedStyle(l).borderBottomWidth, window.devicePixelRatio, innerWidth, innerHeight] as const; });
        for (let i = 0; i < 14; i++) {
          const y0 = await where(); const shot = await page.screenshot(); const y1 = await where();
          if (y1[0] < y0[0]) break;
          const d = await drawn(shot, (y0[0] - 5) * dpr, (y1[0] + 5) * dpr);
          say(`@@note@@${id} ${i} ${JSON.stringify([+y0[0].toFixed(1), +y1[0].toFixed(1), y0[1], y0[2], y0[3], y0[4]])} ${JSON.stringify(d)}`);
          if (i === 1 || i === 6 || i === 11) {
            const ch = Math.min(d.H, Math.round(150 * dpr)); const cw = Math.min(d.W, Math.round(390 * dpr));
            out(`${id}-${i}.png`, await sharp(shot).extract({ left: Math.max(0, (d.W - cw) >> 1), top: Math.max(0, Math.min(d.H - ch, d.row - (ch >> 1))), width: cw, height: ch }).png().toBuffer());
          }
        }
      }
      // The same line on a page that really reloads.
      await page.goto(`${B}/blog/`, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
      await page.evaluate(() => { document.documentElement.style.setProperty('--pull-line', '20%'); document.documentElement.classList.add('pulled'); });
      for (let i = 0; i < 4; i++) { const shot = await page.screenshot(); const d = await drawn(shot, h * 0.2 * dpr, h * dpr); say(`@@note@@${engine}-${size} reloading ${i} ${await page.evaluate(() => getComputedStyle(document.body, '::before').borderTopWidth)} ${JSON.stringify(d)}`); }
      if (size.startsWith('computer')) {
        await page.goto(B + '/blog/', { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
        const pic = page.locator('img[src*="line.f483f5b2"]').first(); await pic.scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);
        say(`@@note@@${engine}-${size} picture ${await pic.evaluate((i: HTMLImageElement) => [i.currentSrc.split('/').pop(), i.naturalWidth, i.complete].join(' '))}`);
        if (dpr === 1) out(`${engine}-${size}-journal.png`, await page.screenshot());
      }
    } finally { await b.close(); }
  });
}

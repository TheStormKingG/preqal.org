import { test, expect, chromium, webkit } from '@playwright/test';
import fs from 'node:fs';
/* TEMPORARY: the live site after the release. */
const B = 'https://preqal.org';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const PATHS = [...fs.readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/preqal\.org([^<]*)/g)].map((m) => m[1]).concat('/no-such-page/', '/e-courses/', '/book/');
const SIZES = [{ n: 'phone', width: 390, height: 844 }, { n: 'computer', width: 1440, height: 900 }];
for (const engine of ['Android', 'Apple']) for (const z of SIZES) test.only(`live pages load, ${engine} ${z.n}`, async () => {
  test.setTimeout(400_000);
  const b = await (engine === 'Android' ? chromium : webkit).launch();
  const bad: string[] = [];
  try {
    const ctx = await b.newContext({ viewport: { width: z.width, height: z.height } });
    await ctx.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
    for (const p of PATHS) {
      const page = await ctx.newPage(); const errs: string[] = [];
      page.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
      const r = await page.goto(B + p, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      const s = await page.evaluate(() => {
        const h = Array.from(document.querySelectorAll<HTMLElement>('main h1, main h2')).find((e) => e.getBoundingClientRect().width > 0 && e.innerText.trim());
        const g = document.querySelector<HTMLElement>('[data-pull-grey]'); const root = document.documentElement;
        return { h: h?.innerText.replace(/\s+/g, ' ').slice(0, 50), panel: !!g, grey: g ? getComputedStyle(g).display : 'missing', wide: root.scrollWidth - root.clientWidth, left: !!document.querySelector('[data-left-page]'), broken: Array.from(document.images).filter((i) => i.complete && !i.naturalWidth && i.getBoundingClientRect().width > 0 && i.getBoundingClientRect().top < innerHeight).length };
      });
      const ok = !!s.h && s.wide <= 0 && !s.left && !s.broken && !errs.length && s.grey !== 'block';
      if (!ok) bad.push(p);
      say(`@@page@@${ok ? 'ok' : 'BAD'} ${engine} ${z.n} ${p} ${r?.status()} ${JSON.stringify(s)} ${errs.join('|')}`);
      if (p === '/no-such-page/') expect(r?.status()).toBe(404);
      await page.close();
    }
  } finally { await b.close(); }
  expect(bad).toEqual([]);
});
for (const engine of ['Android', 'Apple']) test.only(`live pictures and a newer release, ${engine}`, async () => {
  test.setTimeout(200_000);
  const b = await (engine === 'Android' ? chromium : webkit).launch();
  try {
    for (const path of ['/', '/blog/']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      const page = await ctx.newPage(); page.on('pageerror', (e) => say(`@@note@@${engine} error ${e.message.slice(0, 200)}`));
      await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
      let mode = 'slow';
      await page.route((u) => u.origin === B, async (route) => {
        const q = route.request(); const u = q.url();
        if (/index-NEW/.test(u)) return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
        if (q.resourceType() !== 'fetch' || !u.endsWith('/')) return route.fallback();
        await new Promise((r) => setTimeout(r, 1300));
        if (mode === 'slow') return route.fallback();
        const a = await route.fetch(); const t = await a.text();
        return route.fulfill({ response: a, body: t.replace(/\/assets\/index-[\w-]+\.js/, '/assets/index-NEW.js') });
      });
      await page.goto(B + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
      const pull = async () => { for (let go = 1; go <= 4; go++) { const far = await page.evaluate(async (kind) => {
        let far = 0; const el = document.elementFromPoint(200, 200) || document.body;
        const f = (t: string, y: number) => { let e: Event; if (kind === 'touch') { e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); } else e = new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[t]}`, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: y }); el.dispatchEvent(e); };
        f('start', 200); for (let i = 1; i <= 16; i++) { await new Promise((r) => setTimeout(r, 30)); f('move', 200 + i * 15); far = Math.max(far, parseFloat(getComputedStyle(document.getElementById('main')!).translate.split(' ')[1] ?? '0') || 0); } f('end', 440); return far;
      }, path === '/' ? 'pointer' : 'touch').catch(() => 1); if (far) return; await page.waitForTimeout(700); } };
      const id = `live-${engine}-${path === '/' ? 'home' : 'blog'}`;
      await page.evaluate(() => document.querySelector('.page-transition')!.setAttribute('data-before', ''));
      await pull(); await page.waitForTimeout(600); out(`${id}-line.jpg`, await page.screenshot({ type: 'jpeg', quality: 80 })); await page.waitForTimeout(3500);
      out(`${id}-after.jpg`, await page.screenshot({ type: 'jpeg', quality: 80 }));
      expect(await page.evaluate(() => !document.querySelector('[data-before]')), 'refreshed').toBe(true);
      mode = 'newer'; await page.evaluate(() => { (window as unknown as { __here: boolean }).__here = true; });
      await pull(); await page.waitForTimeout(7000);
      const s = await page.evaluate(() => ({ reloaded: !(window as unknown as { __here?: boolean }).__here, left: !!document.querySelector('[data-left-page], [data-left-mark]'), cls: document.documentElement.className, h: document.querySelector<HTMLElement>('main h1')?.innerText, y: document.getElementById('main')!.style.translate, grey: getComputedStyle(document.querySelector('[data-pull-grey]')!).display }));
      say(`@@note@@${id} ${JSON.stringify(s)}`);
      expect(s.reloaded && !s.left && !!s.h && !s.y && s.grey === 'none').toBe(true);
      await ctx.close();
    }
  } finally { await b.close(); }
});

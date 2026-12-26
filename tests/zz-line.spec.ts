import { test, chromium, webkit } from '@playwright/test';
/* TEMPORARY: the thinner line as real browsers draw it, beside the old one, and the Journal picture. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const OLD = '[data-pull-grey]>*{top:-59px!important;height:60px!important;border-bottom-width:3px!important}';
for (const engine of ['Android', 'Apple']) for (const [size, w, h, dpr] of [['phone', 390, 844, 3], ['computer2x', 1440, 900, 2], ['computer1x', 1440, 900, 1]] as const)
  test(`${engine} ${size}`, async () => {
    test.setTimeout(240_000);
    const b = await (engine === 'Android' ? chromium : webkit).launch();
    try {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: size === 'phone' });
      const page = await ctx.newPage();
      await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
      await page.route((u) => u.origin === B, async (route) => { if (route.request().resourceType() === 'fetch' && route.request().url().endsWith('/')) await new Promise((r) => setTimeout(r, 9000)); await route.fallback().catch(() => {}); });
      for (const path of ['/', '/blog/', '/services/']) for (const old of [false, true]) {
        const id = `${engine}-${size}-${path.replace(/\//g, '') || 'home'}-${old ? 'old' : 'new'}`;
        await page.goto(B + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
        if (old) await page.addStyleTag({ content: OLD });
        for (const kind of ['pointer', 'touch']) {
          await page.evaluate(async (k) => {
            const el = document.elementFromPoint(200, 200) || document.body;
            const f = (t: string, y: number) => { let e: Event; if (k === 'touch') { e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); } else e = new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[t]}`, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: y }); el.dispatchEvent(e); };
            f('start', 200); for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 35)); f('move', 200 + i * 24); } f('end', 440);
          }, kind);
          await page.waitForTimeout(700);
          if (await page.evaluate(() => getComputedStyle(document.querySelector('[data-pull-grey]')!).display !== 'none')) break;
        }
        for (let i = 0; i < 2; i++) {
          await page.waitForTimeout(500);
          const y = await page.evaluate(() => { const l = document.querySelector('[data-pull-grey]')!.firstElementChild!; const r = l.getBoundingClientRect(); return [r.bottom, r.height, getComputedStyle(l).borderBottomWidth]; });
          say(`@@note@@${id} ${i} ${JSON.stringify(y)}`);
          out(`${id}-${i}.png`, await page.screenshot());
        }
      }
      if (size !== 'phone') {
        await page.goto(B + '/blog/', { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
        const pic = page.locator('img[src*="line.f483f5b2"]').first(); await pic.scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);
        say(`@@note@@${engine}-${size} picture ${await pic.evaluate((i: HTMLImageElement) => [i.currentSrc.split('/').pop(), i.naturalWidth, i.complete].join(' '))}`);
        out(`${engine}-${size}-journal.png`, await page.screenshot());
      }
    } finally { await b.close(); }
  });

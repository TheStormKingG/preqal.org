import { test, expect, chromium, webkit, devices, type Page, type CDPSession } from '@playwright/test';

/* Pulling down at the very top of a page refreshes it, and nowhere else.
   A slide deck decides for itself what is a pull (SlideDeck); pages that
   scroll are listened to directly. Both show the same motion (PullToRefresh). */

const BASE = 'https://preqal.org';
const DECKS = ['/', '/resources/', '/contact/'];
const SCROLLING = ['/blog/', '/blog/how-the-iso-9001-audit-fee-is-set/', '/services/', '/services/risk-scan/', '/guides/', '/business-growth-assessment/', '/privacy-policy/', '/no-such-page/'];

type Drag = (from: number, to: number, ms: number, lift?: boolean) => Promise<void>;
type Marked = Window & { __here?: boolean };

const slide = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('main section.deck-slide')).findIndex((s) => s.getAttribute('aria-hidden') === 'false'),
  );
const mark = (page: Page) => page.evaluate(() => { (window as Marked).__here = true; });
const refreshed = async (page: Page) => {
  await page.waitForTimeout(1200);
  await page.waitForLoadState('load');
  return page.evaluate(() => !(window as Marked).__here);
};
const greyLeft = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-colour-ripple]');
    return el ? getComputedStyle(el).opacity !== '0' && getComputedStyle(el).display !== 'none' : false;
  });

async function open(page: Page, path: string) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const decline = page.getByRole('button', { name: /Decline/i });
  await decline.click({ timeout: 3000 }).catch(() => {});
  await decline.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(900);
}

const androidDrag = (cdp: CDPSession, page: Page, x: number): Drag => async (from, to, ms, lift = true) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from, id: 1 }] });
  const steps = Math.max(4, Math.round(ms / 24));
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + ((to - from) * i) / steps, id: 1 }] });
    if (ms) await page.waitForTimeout(ms / steps);
  }
  if (lift) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

/* The finger goes back up to where it started, and lifts. */
const androidBack = async (cdp: CDPSession, page: Page) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 200, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(700);
};

const appleDrag = (page: Page, x: number): Drag => (from, to, ms, lift = true) =>
  page.evaluate(async (a) => {
    const el = document.elementFromPoint(a.x, a.from) || document.body;
    const fire = (type: string, y: number) =>
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: a.x, clientY: y }));
    fire('pointerdown', a.from);
    const steps = Math.max(4, Math.round(a.ms / 24));
    for (let i = 1; i <= steps; i++) {
      await new Promise((r) => setTimeout(r, a.ms / steps));
      fire('pointermove', a.from + ((a.to - a.from) * i) / steps);
    }
    if (a.lift) fire('pointerup', a.to);
  }, { x, from, to, ms, lift }).catch((e: Error) => {
    // Letting go can refresh the page, which takes this call's answer with it.
    if (!/context was destroyed|navigation/i.test(e.message)) throw e;
  });

for (const engine of ['Android', 'Apple'] as const) {
  for (const path of DECKS) {
    test(`${engine}: pulling down on the first slide of ${path} refreshes it, and only there`, async () => {
      test.setTimeout(120_000);
      const browser = await (engine === 'Android' ? chromium : webkit).launch();
      try {
        const device = devices[engine === 'Android' ? 'Galaxy S9+' : 'iPhone 13'];
        const ctx = await browser.newContext({ ...device });
        const page = await ctx.newPage();
        const x = device.viewport.width / 2 + 30;
        const cdp = engine === 'Android' ? await ctx.newCDPSession(page) : null;
        const drag = cdp ? androidDrag(cdp, page, x) : appleDrag(page, x);
        /* As quick as the engine will take it: four moves with no pause. */
        const flick = (from: number, to: number) => (engine === 'Android' ? androidDrag(cdp!, page, x)(from, to, 0) : drag(from, to, 60));
        await open(page, path);
        expect(await slide(page)).toBe(0);

        await mark(page);
        await drag(200, 270, 400);
        expect(await refreshed(page), 'a short pull springs back').toBe(false);
        await flick(200, 380);
        expect(await refreshed(page), 'a flick is not a pull').toBe(false);

        // Down one slide, then swipe back up twice, faster than the deck settles.
        await drag(500, 260, 120);
        await page.waitForTimeout(1700);
        expect(await slide(page)).toBe(1);
        await drag(200, 440, 450);
        await page.waitForTimeout(150);
        await drag(200, 440, 450);
        expect(await slide(page)).toBe(0);
        expect(await refreshed(page), 'swiping back up to the first slide never refreshes it').toBe(false);

        await drag(200, 440, 500);
        expect(await refreshed(page), 'a pull at rest on the first slide does').toBe(true);
        await page.waitForTimeout(1800);
        expect(new URL(page.url()).pathname, 'on the same page').toBe(path);
        expect(await slide(page)).toBe(0);
        expect(await greyLeft(page), 'in full colour').toBe(false);
      } finally {
        await browser.close();
      }
    });
  }
}

/* Touch events, as a scrolling page hears them on an iPhone. */
const appleTouch = (page: Page, x: number): Drag => (from, to, ms) =>
  page.evaluate(async (a) => {
    const el = document.elementFromPoint(a.x, a.from) || document.body;
    const fire = (type: string, y: number) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: a.x, clientY: y }] });
      el.dispatchEvent(e);
    };
    fire('touchstart', a.from);
    const steps = Math.max(4, Math.round(a.ms / 24));
    for (let i = 1; i <= steps; i++) {
      await new Promise((r) => setTimeout(r, a.ms / steps));
      fire('touchmove', a.from + ((a.to - a.from) * i) / steps);
    }
    fire('touchend', a.to);
  }, { x, from, to, ms }).catch((e: Error) => {
    if (!/context was destroyed|navigation/i.test(e.message)) throw e;
  });

for (const engine of ['Android', 'Apple'] as const) {
  test(`${engine}: pages that scroll refresh from the very top, and only from there`, async () => {
    test.setTimeout(240_000);
    const browser = await (engine === 'Android' ? chromium : webkit).launch();
    try {
      const device = devices[engine === 'Android' ? 'Galaxy S9+' : 'iPhone 13'];
      const ctx = await browser.newContext({ ...device });
      const page = await ctx.newPage();
      const cdp = engine === 'Android' ? await ctx.newCDPSession(page) : null;
      const drag = cdp ? androidDrag(cdp, page, 200) : appleTouch(page, 200);
      for (const path of SCROLLING) {
        await open(page, path);
        await mark(page);
        await drag(200, 270, 300);
        await expect.poll(() => page.evaluate(() => document.getElementById('main')!.style.translate), { message: `${path} springs back` }).toBe('');
        await page.evaluate(() => window.scrollTo(0, 300));
        await page.waitForTimeout(150);
        await drag(200, 440, 400);
        expect(await refreshed(page), `${path} from further down only scrolls`).toBe(false);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(150);
        await drag(200, 440, 450);
        expect(await refreshed(page), `${path} from the top refreshes`).toBe(true);
        expect(new URL(page.url()).pathname).toBe(path);
        await expect.poll(() => page.evaluate(() => document.getElementById('main')!.style.translate), { message: `${path} closes up again`, timeout: 2500 }).toBe('');
      }
    } finally {
      await browser.close();
    }
  });
}

test('the pull: the drop lets go exactly where letting go refreshes, and the page opens held, then closes', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'] });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const drag = androidDrag(cdp, page, 200);
    const seen = () =>
      page.evaluate(() => ({
        gap: parseFloat(document.getElementById('main')!.style.translate.split(' ')[1] ?? '0'),
        mark: Number(document.querySelector<SVGElement>('.pull-mark')!.style.opacity),
      }));
    await open(page, '/');
    await drag(200, 300, 300, false);
    let at = await seen();
    expect(at.gap, 'the page follows at half the distance').toBeCloseTo(46, 0);
    expect(at.mark, 'still a drop').toBe(0);
    await androidBack(cdp, page);
    await drag(200, 380, 300, false);
    await page.waitForTimeout(350);
    at = await seen();
    expect(at.gap).toBeGreaterThan(80);
    expect(at.mark, 'now the mark').toBe(1);
    await androidBack(cdp, page);
    await page.addInitScript(() => {
      const w = window as unknown as { __gaps: number[]; __side: number };
      w.__gaps = [];
      w.__side = 0;
      const look = () => {
        const main = document.getElementById('main');
        if (main) w.__gaps.push(parseFloat(getComputedStyle(main).translate.split(' ')[1] ?? '0'));
        const view = document.querySelector('.page-transition');
        if (view) w.__side = Math.max(w.__side, Math.abs(view.getBoundingClientRect().left));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await drag(200, 440, 450);
    await page.waitForTimeout(4500);
    const gaps = await page.evaluate(() => (window as unknown as { __gaps: number[] }).__gaps);
    expect(await page.evaluate(() => (window as unknown as { __side: number }).__side), 'without swiping in from the side').toBe(0);
    expect(gaps[0], 'the fresh page opens held down').toBe(66);
    expect(gaps[gaps.length - 1], 'and closes up').toBe(0);
    expect(gaps.every((v, i) => i === 0 || v <= gaps[i - 1] + 0.01), 'in one smooth move').toBe(true);
  } finally {
    await browser.close();
  }
});

test('with reduced motion the page stays put, and a pull still refreshes', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'], reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const drag = androidDrag(cdp, page, 200);
    for (const path of ['/', '/blog/']) {
      await open(page, path);
      await mark(page);
      await page.evaluate(() => {
        const w = window as unknown as { __moved: boolean };
        w.__moved = false;
        new MutationObserver(() => { if (document.getElementById('main')!.style.translate) w.__moved = true; }).observe(document.getElementById('main')!, { attributes: true });
      });
      await drag(200, 340, 300, false);
      expect(await page.evaluate(() => (window as unknown as { __moved: boolean }).__moved)).toBe(false);
      expect(await page.locator('[data-pull-drop]').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible');
      await androidBack(cdp, page);
      await drag(200, 440, 450);
      expect(await refreshed(page), path).toBe(true);
    }
  } finally {
    await browser.close();
  }
});

for (const size of [{ n: 'computer', width: 1440, height: 813 }, { n: 'phone', width: 390, height: 844 }]) {
  test(`live fonts, glow and grey ${size.n}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize(size);
    for (const path of ['/', '/resources/', '/contact/', '/blog/', '/blog/how-the-iso-9001-audit-fee-is-set/', '/services/systems-builder/', '/guides/', '/business-growth-assessment/', '/ace/', '/privacy-policy/']) {
      await open(page, path);
      const r = await page.evaluate(() => {
        const f: Record<string, number> = {};
        document.querySelectorAll<HTMLElement>('body *').forEach((el) => { if (Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim()) && el.getBoundingClientRect().width) { const k = getComputedStyle(el).fontFamily.split(',')[0]; f[k] = (f[k] ?? 0) + 1; } });
        return { f, loaded: document.fonts.check('400 16px Rubik') && document.fonts.check('700 16px Rubik'), h1: document.querySelector('h1')?.textContent, side: document.documentElement.scrollWidth - innerWidth };
      });
      process.stdout.write(`@@live@@${size.n} ${path} ${JSON.stringify(r)}\n`);
      if (['/', '/resources/', '/blog/'].includes(path)) {
        const s = (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64');
        for (let i = 0, n = 0; i < s.length; i += 6000, n++) process.stdout.write(`@@L${size.n}-${path.replace(/\//g, '') || 'home'}.jpg@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}\n`);
      }
    }
    for (const path of DECKS) {
      await open(page, path);
      for (let i = 0; i < 3; i++) {
        const grey = page.evaluate(() => new Promise<string>((ok) => {
          let seen = false; const t0 = performance.now(); const el = document.querySelector<HTMLElement>('[data-colour-ripple]')!;
          const go = () => { if (/grayscale\(1/.test(el.style.backdropFilter)) seen = true; if (performance.now() - t0 < 2200) requestAnimationFrame(go); else ok(`grey=${seen} colour=${el.style.display === 'none'}`); };
          go();
        }));
        await page.keyboard.press('ArrowDown');
        process.stdout.write(`@@live@@${size.n} ${path} slide ${i + 2} ${await grey}\n`);
      }
    }
  });
}


test('live pull picture', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
    for (const [path, id] of [['/', 'home'], ['/blog/', 'journal']]) {
      await open(page, path);
      await androidDrag(cdp, page, 250)(260, 445, 500, false); await page.waitForTimeout(400);
      const s = (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64');
      for (let i = 0, n = 0; i < s.length; i += 6000, n++) process.stdout.write(`@@pull-${id}.jpg@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}\n`);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(2500);
    }
  } finally { await browser.close(); }
});

for (const [name, path] of [['assess', '/business-growth-assessment/'], ['privacy', '/privacy-policy/']]) test.only(`trace ${name}`, async () => {
  test.setTimeout(90_000);
  const browser = await webkit.launch();
  try {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => process.stdout.write(`@@trace@@${name} error ${e.message.slice(0, 300)}\n`));
    page.on('console', (m) => { if (m.type() === 'error') process.stdout.write(`@@trace@@${name} console ${m.text().slice(0, 200)}\n`); });
    page.on('framenavigated', (f) => { if (f === page.mainFrame()) process.stdout.write(`@@trace@@${name} nav ${f.url()} ${Date.now() % 1e6}\n`); });
    await page.addInitScript(() => {
      const w = window as unknown as { __t: unknown[]; __n: number }; w.__t = []; w.__n = 0; let last = '';
      const look = () => { const m = document.getElementById('main'); const v = document.querySelector('.page-transition'); const k = [m?.style.translate, document.documentElement.className, v?.children.length, v?.className, document.visibilityState].join('|'); if (k !== last) { w.__t.push([Math.round(performance.now()), k]); last = k; } };
      setInterval(look, 20); const r = () => { w.__n++; requestAnimationFrame(r); }; requestAnimationFrame(r);
    });
    await open(page, path);
    await appleTouch(page, 200)(200, 440, 450);
    for (const s of [1500, 2500, 3000, 4000]) { await page.waitForTimeout(s); const r = await page.evaluate(() => { const w = window as unknown as { __t: unknown[][]; __n: number }; return { now: Math.round(performance.now()), frames: w.__n, t: w.__t.slice(0, 6).concat(w.__t.slice(-4)) }; }); process.stdout.write(`@@trace@@${name} ${JSON.stringify(r)}\n`); }
  } finally { await browser.close(); }
});

import { test, expect, chromium, webkit, devices, type Page, type CDPSession } from '@playwright/test';

/* Pulling down at the very top of a page refreshes it, and nowhere else.
   A slide deck decides for itself what is a pull (SlideDeck); pages that
   scroll are listened to directly. Both show the same motion (PullToRefresh):
   the screen greys with the pull, and colour comes back from the top down
   behind a line that takes as long as the refresh does (lib/refreshSweep). */

const BASE = 'https://preqal.org';
const DECKS = ['/', '/resources/', '/contact/'];
const SCROLLING = ['/blog/', '/blog/how-the-iso-9001-audit-fee-is-set/', '/services/', '/services/risk-scan/', '/guides/', '/business-growth-assessment/', '/privacy-policy/', '/no-such-page/'];

type Drag = (from: number, to: number, ms: number, lift?: boolean) => Promise<void>;
/** What the screen looked like, frame by frame. */
type Frame = { t: number; grey: number; line: number; gap: number; fresh: boolean; side: number };
type Watched = Window & { __film: Frame[] };

const slide = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('main section.deck-slide')).findIndex((s) => s.getAttribute('aria-hidden') === 'false'),
  );
/* A refresh draws the page again, so whatever was on it before is gone. */
const mark = (page: Page) => page.evaluate(() => { document.querySelector('.page-transition')!.setAttribute('data-before', ''); });
const isFresh = (page: Page) => page.evaluate(() => !document.querySelector('[data-before]'));
const refreshed = async (page: Page) => {
  await page.waitForTimeout(1200);
  await page.waitForLoadState('load');
  return isFresh(page);
};
const film = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as Watched;
    w.__film = [];
    const look = () => {
      const panel = document.querySelector<HTMLElement>('[data-pull-grey]')!;
      const css = getComputedStyle(panel);
      const shown = css.display !== 'none' && css.opacity !== '0';
      const m = css.transform.match(/matrix\(([^)]+)\)/);
      w.__film.push({
        t: performance.now(),
        grey: shown ? Number((css.backdropFilter || css.getPropertyValue('-webkit-backdrop-filter')).match(/grayscale\(([\d.]+)/)?.[1] ?? 0) : 0,
        line: shown && m ? parseFloat(m[1].split(',')[5]) / panel.offsetHeight : 0,
        gap: parseFloat(document.getElementById('main')!.style.translate.split(' ')[1] ?? '0'),
        fresh: !document.querySelector('[data-before]'),
        side: Math.abs(document.querySelector('.page-transition')!.getBoundingClientRect().left),
      });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const seenFilm = (page: Page) => page.evaluate(() => (window as unknown as Watched).__film);
/* Holds up the refresh, which asks for the page's own address again. */
const answerIn = (page: Page, ms: number) =>
  page.route((url) => url.origin === BASE, async (route) => {
    if (route.request().resourceType() !== 'fetch' || !route.request().url().endsWith('/')) return route.fallback();
    await new Promise((ok) => setTimeout(ok, ms));
    await route.fallback().catch(() => {});
  });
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
      const browser = await (engine === 'Android' ? chromium : webkit).launch(engine === "Android" || (engine as string) === "Chrome" ? {} : { args: [] });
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
        await expect.poll(() => slide(page)).toBe(0);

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
        await expect.poll(() => slide(page)).toBe(0);
        expect(await refreshed(page), 'swiping back up to the first slide never refreshes it').toBe(false);

        await drag(200, 440, 500);
        expect(await refreshed(page), 'a pull at rest on the first slide does').toBe(true);
        await page.waitForTimeout(1800);
        expect(new URL(page.url()).pathname, 'on the same page').toBe(path);
        await expect.poll(() => slide(page)).toBe(0);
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
    const browser = await (engine === 'Android' ? chromium : webkit).launch(engine === "Android" || (engine as string) === "Chrome" ? {} : { args: [] });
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

test('the pull: the drop lets go exactly where letting go refreshes, and the grey follows the finger', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'] });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const drag = androidDrag(cdp, page, 200);
    const mk = () => page.evaluate(() => Number(document.querySelector<SVGElement>('.pull-mark')!.style.opacity));
    const now = async () => (await seenFilm(page)).at(-1)!;
    for (const path of ['/', '/blog/']) {
      await open(page, path);
      await film(page);
      await mark(page);
      await drag(200, 300, 300, false);
      await page.waitForTimeout(80);
      expect((await now()).gap, 'the page follows at half the distance').toBeCloseTo(path === '/' ? 46 : 47, 0);
      expect((await now()).grey, 'part way to grey').toBeGreaterThan(0.4);
      expect((await now()).grey).toBeLessThan(0.9);
      expect(await mk(), 'still a drop').toBe(0);
      await androidBack(cdp, page);
      expect((await now()).grey, 'let go early, the colour comes back').toBe(0);
      await drag(200, 380, 300, false);
      await page.waitForTimeout(350);
      expect((await now()).gap).toBeGreaterThan(80);
      expect((await now()).grey, 'fully grey').toBe(1);
      expect(await mk(), 'now the mark').toBe(1);
      await androidBack(cdp, page);
      expect((await now()).grey).toBe(0);
      expect(await isFresh(page), 'and nothing was refreshed').toBe(false);
    }
  } finally {
    await browser.close();
  }
});

for (const engine of ['Android', 'Apple'] as const) {
  for (const [speed, ms] of [['at once', 0], ['after 3 seconds', 3000]] as const) {
    test(`${engine}: the colour line keeps moving and lands on a refreshed page, answered ${speed}`, async () => {
      test.setTimeout(120_000);
      const browser = await (engine === 'Android' ? chromium : webkit).launch(engine === "Android" || (engine as string) === "Chrome" ? {} : { args: [] });
      try {
        const ctx = await browser.newContext({ ...devices[engine === 'Android' ? 'Galaxy S9+' : 'iPhone 13'] });
        const page = await ctx.newPage();
        const cdp = engine === 'Android' ? await ctx.newCDPSession(page) : null;
        for (const path of ['/', '/blog/']) {
          const drag = cdp ? androidDrag(cdp, page, 200) : path === '/' ? appleDrag(page, 200) : appleTouch(page, 200);
          await open(page, path);
          await answerIn(page, ms);
          await mark(page);
          await film(page);
          await drag(200, 440, 450);
          await expect.poll(async () => (await seenFilm(page)).at(-1)!.fresh, { timeout: ms + 5000 }).toBe(true);
          await expect.poll(async () => { const f = (await seenFilm(page)).at(-1)!; return f.grey + f.gap; }, { timeout: 5000 }).toBe(0);
          const shots = await seenFilm(page);
          const first = shots.findIndex((f) => f.line > 0);
          const last = shots.length - 1 - [...shots].reverse().findIndex((f) => f.line > 0);
          const run = shots.slice(first, last + 1);
          expect(run.every((f, i) => i === 0 || f.line >= run[i - 1].line - 0.001), `${path} the line only ever goes down`).toBe(true);
          expect(run.every((f) => f.grey === 1), `${path} fully grey below it all the way`).toBe(true);
          expect(shots.slice(last + 1).every((f) => f.grey === 0), `${path} and no grey after it`).toBe(true);
          expect(run[0].line, `${path} sets off from the top`).toBeLessThan(0.3);
          const drawn = shots.findIndex((f) => f.fresh);
          expect(drawn, `${path} the page is fresh before the line lands`).toBeLessThanOrEqual(last + 1); // + 1: a slow machine may draw both in one frame
          expect(shots[drawn].line, `${path} and the line never lands before it`).toBeLessThan(0.93);
          expect(Math.max(...shots.map((f) => f.side)), `${path} nothing swipes in from the side`).toBe(0);
          if (ms) {
            const waited = run.filter((f) => f.t < shots[drawn].t);
            for (let t = waited[0].t; t + 700 < shots[drawn].t; t += 350) {
              const part = waited.filter((f) => f.t >= t && f.t < t + 700);
              if (part.length > 1) expect(part.at(-1)!.line - part[0].line, `${path} still moving ${Math.round(t - waited[0].t)}ms in`).toBeGreaterThan(0.003);
            }
          }
          await page.unrouteAll({ behavior: 'ignoreErrors' });
        }
      } finally {
        await browser.close();
      }
    });
  }
}

/* Stefan, 26 Dec 2026: the logo goes up under the top bar whole. It used to be
   cut off flat at the bottom too, by a holder that shrank with the gap. */
for (const engine of ['Android', 'Apple'] as const) {
  test(`${engine}: only the top bar ever hides the logo, on the way down and on the way up`, async () => {
    test.setTimeout(120_000);
    type Seen = { low: number; edge: number; top: number; gap: number };
    type Looking = Window & { __logo: Seen[]; __watch: boolean };
    const browser = await (engine === 'Android' ? chromium : webkit).launch(engine === "Android" || (engine as string) === "Chrome" ? {} : { args: [] });
    try {
      const ctx = await browser.newContext({ ...devices[engine === 'Android' ? 'Galaxy S9+' : 'iPhone 13'] });
      const page = await ctx.newPage();
      const cdp = engine === 'Android' ? await ctx.newCDPSession(page) : null;
      for (const path of ['/', '/blog/']) {
        const drag = cdp ? androidDrag(cdp, page, 200) : path === '/' ? appleDrag(page, 200) : appleTouch(page, 200);
        await open(page, path);
        for (const to of [300, 440]) {
          await mark(page);
          await page.evaluate(() => {
            const w = window as unknown as Looking;
            w.__logo = [];
            w.__watch = true;
            const layer = document.querySelector<HTMLElement>('[data-pull-drop]')!;
            const look = () => {
              if (getComputedStyle(layer).visibility === 'visible') {
                const box = layer.getBoundingClientRect();
                const ring = layer.querySelector<SVGElement>('.pull-ring')!;
                const drop = layer.querySelector('path')!.getBoundingClientRect();
                const turning = ring.getBoundingClientRect(); // its box grows and shrinks as it turns, about the middle
                const low = Math.max(box.top, drop.height ? drop.bottom : 0, Number(ring.style.opacity) > 0 ? (turning.top + turning.bottom) / 2 + 24.75 : 0);
                w.__logo.push({ low, edge: box.bottom, top: box.top, gap: parseFloat(document.getElementById('main')!.style.translate.split(' ')[1] ?? '0') });
              }
              if (w.__watch) requestAnimationFrame(look);
            };
            requestAnimationFrame(look);
          });
          await drag(200, to, 450);
          await page.waitForTimeout(to === 440 ? 2600 : 900);
          const seen = await page.evaluate(() => {
            const w = window as unknown as Looking;
            w.__watch = false;
            return w.__logo;
          });
          expect(seen.length, `${path} it was there`).toBeGreaterThan(0); // a slow machine draws few frames
          for (const s of seen) {
            expect(s.low, `${path} nothing cuts it from below`).toBeLessThanOrEqual(s.edge);
            expect(s.low - s.top, `${path} and the page never reaches it`).toBeLessThanOrEqual(s.gap + 2.5);
          }
          expect(await isFresh(page), `${path} pulled to ${to}`).toBe(to === 440);
        }
      }
    } finally {
      await browser.close();
    }
  });
}

test('a refresh that fails, or is walked away from, gives the colour back', async () => {
  test.setTimeout(90_000);
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'] });
    const page = await ctx.newPage();
    const drag = androidDrag(await ctx.newCDPSession(page), page, 200);
    await open(page, '/blog/');
    await mark(page);
    await film(page);
    await ctx.setOffline(true);
    await drag(200, 440, 450);
    await expect(page.getByText('Could not refresh.')).toBeVisible();
    await expect.poll(async () => { const f = (await seenFilm(page)).at(-1)!; return f.grey + f.gap; }).toBe(0);
    expect(await isFresh(page), 'the page is left as it was').toBe(false);
    await expect(page.getByText('Could not refresh.')).toHaveCount(0, { timeout: 8000 });
    await ctx.setOffline(false);

    await answerIn(page, 6000);
    await drag(200, 440, 450);
    await page.waitForTimeout(800);
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Contact' }).click();
    await page.waitForTimeout(2600);
    expect(new URL(page.url()).pathname).toMatch(/^\/contact/);
    const f = (await seenFilm(page)).at(-1)!;
    expect(f.grey + f.gap, 'another page opens in colour, not held down').toBe(0);
    expect(await greyLeft(page)).toBe(false);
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
      expect(await page.locator('[data-pull-grey]').evaluate((el) => getComputedStyle(el).display), 'in colour throughout').toBe('none');
      expect(await page.locator('[data-pull-drop]').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
    }
  } finally {
    await browser.close();
  }
});

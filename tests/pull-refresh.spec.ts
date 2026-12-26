import { test, expect, chromium, webkit, devices, type Page, type CDPSession } from '@playwright/test';

/* Pulling down at the very top of a page refreshes it, and nowhere else.
   The deck pages do it themselves (SlideDeck); pages that scroll leave it to
   the phone, so for those the test is that nothing on the page is in its way. */

const BASE = 'http://localhost:3000';
const DECKS = ['/', '/resources/', '/contact/'];
const SCROLLING = ['/blog/', '/blog/how-the-iso-9001-audit-fee-is-set/', '/services/', '/services/risk-scan/', '/guides/', '/business-growth-assessment/', '/ace/', '/privacy-policy/', '/no-such-page/'];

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
    test.only(`${engine}: pulling down on the first slide of ${path} refreshes it, and only there`, async () => {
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

test.only('pages that scroll leave pull to refresh to the phone', async () => {
  test.setTimeout(180_000);
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'] });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    for (const path of SCROLLING) {
      await open(page, path);
      await page.evaluate(() => {
        (window as unknown as { __stopped: number }).__stopped = 0;
        window.addEventListener('touchmove', (e) => { if (e.defaultPrevented) (window as unknown as { __stopped: number }).__stopped++; });
      });
      await androidDrag(cdp, page, 200)(200, 420, 400);
      const blocked = await page.evaluate(() => {
        const found: string[] = [];
        if ((window as unknown as { __stopped: number }).__stopped) found.push('touchmove cancelled');
        for (let el: Element | null = document.elementFromPoint(200, 200); el; el = el.parentElement) {
          const cs = getComputedStyle(el);
          if (!/auto|pan-y|manipulation/.test(cs.touchAction)) found.push(`${el.tagName} touch-action ${cs.touchAction}`);
          if (cs.overscrollBehaviorY !== 'auto') found.push(`${el.tagName} overscroll ${cs.overscrollBehaviorY}`);
        }
        return found;
      });
      expect(blocked, path).toEqual([]);
    }
  } finally {
    await browser.close();
  }
});

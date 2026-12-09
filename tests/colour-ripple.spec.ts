import { test, expect, type Page } from '@playwright/test';

/* Moving onto a phase slide turns the whole screen grey; the badge's pop
   sends a ripple out that brings the colour back. Slides without a badge
   stay in colour, and reduced motion never goes grey. */

const URL = 'http://localhost:3000/';

const grey = (page: Page) =>
  page.locator('[data-colour-ripple="grey"]').evaluate((el) => {
    const s = (el as HTMLElement).style;
    return {
      shown: s.display !== 'none',
      filter: s.backdropFilter || (s as unknown as Record<string, string>).webkitBackdropFilter || '',
      mask: s.maskImage || (s as unknown as Record<string, string>).webkitMaskImage || '',
    };
  });

async function open(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Decline/i }).click().catch(() => {});
  await page.waitForTimeout(1200);
}

test('a phase slide starts grey and the ripple from its badge brings the colour back', async ({ page }) => {
  await open(page);
  expect((await grey(page)).shown, 'the hero is in colour').toBe(false);

  await page.keyboard.press('ArrowDown'); // Phase 01
  await page.waitForTimeout(3200);
  expect((await grey(page)).shown, 'colour is back once the ripple has run').toBe(false);

  /* The whole move takes 0.9s, so watch every frame rather than sampling. */
  await page.evaluate(() => {
    const w = window as unknown as { __g: { t: number; shown: boolean; filter: string; mask: string }[] };
    w.__g = [];
    const t0 = performance.now();
    const loop = (now: number) => {
      const el = Array.from(document.querySelectorAll('[data-colour-ripple="grey"]')).pop() as HTMLElement;
      w.__g.push({ t: now - t0, shown: el.style.display !== 'none', filter: el.style.backdropFilter, mask: el.style.maskImage });
      if (now - t0 < 1600) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.press('ArrowDown'); // Phase 02
  await page.waitForTimeout(1700);
  const log = await page.evaluate(() => (window as unknown as { __g: { t: number; shown: boolean; filter: string; mask: string }[] }).__g);
  const greyNoHole = log.findIndex((f) => f.shown && f.filter.includes('grayscale(1)') && (f.mask === 'none' || f.mask === ''));
  const firstHole = log.findIndex((f) => /transparent/.test(f.mask));
  expect(greyNoHole, 'fully grey before the badge pops').toBeGreaterThan(-1);
  expect(firstHole, 'then the ripple opens').toBeGreaterThan(greyNoHole);
  const back = log.findIndex((f, i) => i > firstHole && !f.shown);
  expect(back, 'and the colour is back').toBeGreaterThan(firstHole);
  expect(log[back].t, 'all within about 0.9s of the move (with room for a slow runner)').toBeLessThan(1400);

  // The ripple was a growing hole of colour centred on the 02 badge.
  const [, x, y] = log[firstHole].mask.match(/circle at ([\d.]+)px ([\d.]+)px/)!.map(Number);
  const badge = (await page.locator('section[aria-hidden="false"] [data-phase-badge]').boundingBox())!;
  expect(Math.abs(x - (badge.x + badge.width / 2))).toBeLessThan(6);
  expect(Math.abs(y - (badge.y + badge.height / 2))).toBeLessThan(6);
  expect((await grey(page)).shown, 'colour everywhere after the wave').toBe(false);
});

test('slides with no badge stay in colour', async ({ page }) => {
  await open(page);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(i < 5 ? 2600 : 400);
  }
  // Now on the proof slide.
  await page.waitForTimeout(500);
  expect((await grey(page)).shown).toBe(false);
});

test('reduced motion: never grey', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  expect((await grey(page)).shown).toBe(false);
  await ctx.close();
});

/* The live page is pre-built for search engines and that HTML carries a
   lifeless copy of the recolour layer (and, from older builds, the water
   ring canvas and bend filter). Recreate the leftovers and check the live
   grey layer is the only thing left. */
test('leftover layers from the pre-built page are cleared', async ({ page }) => {
  await page.route(URL, async (route) => {
    const res = await route.fetch();
    const html = (await res.text()).replace(
      '</body>',
      '<div data-colour-ripple="grey" style="display:none"></div>' +
        '<canvas data-colour-ripple="light" style="display:none"></canvas>' +
        '<svg data-colour-ripple="filter" width="0" height="0"><filter id="preqal-water"></filter></svg></body>',
    );
    await route.fulfill({ response: res, body: html });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const counts = await page.evaluate(() => ({
    grey: document.querySelectorAll('[data-colour-ripple="grey"]').length,
    light: document.querySelectorAll('[data-colour-ripple="light"]').length,
    filters: document.querySelectorAll('#preqal-water').length,
  }));
  expect(counts).toEqual({ grey: 1, light: 0, filters: 0 });
});

/* Stefan, 9 Dec 2026: the recolour alone, with no water rings and no bend. */
test('the colour comes back with no rings and no bend', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const w = window as unknown as { __seen: { canvas: boolean; filter: boolean } };
    w.__seen = { canvas: false, filter: false };
    const t0 = performance.now();
    const loop = (now: number) => {
      if (document.querySelector('canvas[data-colour-ripple]')) w.__seen.canvas = true;
      if (document.querySelector('[style*="url(#"]')) w.__seen.filter = true;
      if (now - t0 < 1500) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1600);
  expect(await page.evaluate(() => (window as unknown as { __seen: unknown }).__seen)).toEqual({ canvas: false, filter: false });
});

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

  await page.keyboard.press('ArrowDown'); // Phase 02
  await page.waitForTimeout(500);
  let g = await grey(page);
  expect(g.shown, 'grey as the move starts').toBe(true);
  expect(g.filter).toContain('grayscale(1)');
  expect(g.mask, 'no colour yet: the badge has not popped').toBe('none');

  // The ripple: a growing hole of colour centred on the 02 badge.
  await page.waitForFunction(
    () => /transparent [1-9]\d*/.test((document.querySelector('[data-colour-ripple="grey"]') as HTMLElement).style.maskImage),
    null,
    { polling: 'raf', timeout: 4000 },
  );
  g = await grey(page);
  const [, x, y] = g.mask.match(/circle at ([\d.]+)px ([\d.]+)px/)!.map(Number);
  const badge = (await page.locator('section[aria-hidden="false"] [data-phase-badge]').boundingBox())!;
  expect(Math.abs(x - (badge.x + badge.width / 2))).toBeLessThan(6);
  expect(Math.abs(y - (badge.y + badge.height / 2))).toBeLessThan(6);

  await page.waitForTimeout(2500);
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

import { test, expect, type Page } from '@playwright/test';

/* The particle field behind the Home deck: dark dust on the light ground,
   which streaks when the reader changes slide. */

const inked = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector('canvas[data-particle-field]') as HTMLCanvasElement | null;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return -1;
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 8) n++;
    return n;
  });

test('the field is drawn behind the deck and never takes a click', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const canvas = page.locator('canvas[data-particle-field]');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveCSS('pointer-events', 'none');
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  expect(await inked(page), 'grains are on the canvas').toBeGreaterThan(50);
});

test('changing slide stretches the grains into streaks, then they settle', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const rest = await inked(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(160);
  const warp = await inked(page);
  expect(warp, 'streaks cover far more of the canvas than dots').toBeGreaterThan(rest * 2);
  await page.waitForTimeout(3000);
  expect(await inked(page), 'and it coasts back to dots').toBeLessThan(warp / 2);
});

test('with reduced motion the field is drawn once and holds still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const before = await inked(page);
  // Still dots only, and where they fall is random, so the bar is just "something is drawn".
  expect(before).toBeGreaterThan(8);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  expect(await inked(page)).toBe(before);
});

test('the field is on every public page, and off the working screens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/contact', '/resources', '/services', '/services/risk-scan', '/e-courses', '/privacy-policy']) {
    await page.goto(`http://localhost:3000${path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await expect(page.locator('canvas[data-particle-field]'), path).toHaveCount(1);
    expect(await inked(page), `${path} has grains`).toBeGreaterThan(50);
  }
  await page.goto('http://localhost:3000/tools/mdst', { waitUntil: 'networkidle' });
  await expect(page.locator('canvas[data-particle-field]')).toHaveCount(0);
});

test('scrolling a long page stirs the field, and it settles again', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/privacy-policy', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const rest = await inked(page);
  await page.mouse.wheel(0, 1400);
  await page.waitForTimeout(140);
  const stirred = await inked(page);
  expect(stirred).toBeGreaterThan(rest * 1.5);
  await page.waitForTimeout(3000);
  expect(await inked(page)).toBeLessThan(stirred);
});

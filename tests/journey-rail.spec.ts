import { test, expect, type Page } from '@playwright/test';

/* The journey rail: the five phases as one line that stays still while the
   slides move. It shows on phase slides only, fills to the open phase, and
   on a wide screen its stops jump to their phase. */

async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  const decline = page.getByRole('button', { name: /Decline/i });
  await decline.click({ timeout: 2500 }).catch(() => {});
  await page.waitForTimeout(1200);
}

const openSlide = (page: Page) =>
  page.evaluate(() => document.querySelector('main section[aria-hidden="false"]')?.getAttribute('aria-label') ?? '');

test('the rail waits for the first phase, then marks where the reader is', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 1440, 900);
  const rail = page.getByRole('navigation', { name: 'The five phases' });
  await expect(rail).toBeHidden(); // aria-hidden on the hero slide

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1400);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1400);
  expect(await openSlide(page)).toContain('Phase 02');
  await expect(page.getByRole('button', { name: 'Phase 02, The Look' })).toHaveAttribute('aria-current', 'step');
});

test('a stop on the rail jumps to its phase', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 1440, 900);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1400);
  await page.getByRole('button', { name: 'Phase 04, The Standard' }).click();
  await page.waitForTimeout(1400);
  expect(await openSlide(page)).toContain('Phase 04');
});

test('each rail stop is a full 44px tap target', async ({ page }) => {
  await open(page, 1440, 900);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1400);
  const box = await page.getByRole('button', { name: 'Phase 01, The Idea' }).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test('phase labels carry the number once, with no middle dot', async ({ page }) => {
  await open(page, 390, 844);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1400);
  // The slide's own name for screen readers keeps "Phase 01"; the visible label does not.
  const slide = page.locator('main section[aria-hidden="false"]');
  await expect(slide.locator('p', { hasText: /Phase 01\s*·/ })).toHaveCount(0);
  await expect(slide.locator('p', { hasText: /^The Idea$/ })).toHaveCount(1);
});

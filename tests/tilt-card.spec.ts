import { test, expect, chromium, devices, type Page } from '@playwright/test';

/* The hero and phase photographs lean under the pointer on desktop and follow
   the phone's tilt on touch screens. */

const URL = 'http://localhost:3000/';

const angles = (page: Page) =>
  page.locator('[data-tilt-card]').first().evaluate((el) => {
    const t = (el as HTMLElement).style.transform;
    const num = (re: RegExp) => Number(t.match(re)?.[1] ?? 0);
    return { x: num(/rotateX\((-?[\d.]+)deg\)/), y: num(/rotateY\((-?[\d.]+)deg\)/), lifted: /translateY\(-/.test(t) };
  });

test('desktop: the card lifts and the corner under the pointer sinks', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  expect(await page.locator('[data-tilt-card]').count()).toBe(6); // hero + five phases

  const box = (await page.locator('[data-tilt-frame]').first().boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.1, { steps: 6 });
  await page.waitForTimeout(900);
  let a = await angles(page);
  expect(a.lifted).toBe(true);
  expect(a.x, 'top edge goes away').toBeGreaterThan(3);
  expect(a.y, 'left edge goes away').toBeLessThan(-3);

  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.9, { steps: 6 });
  await page.waitForTimeout(900);
  a = await angles(page);
  expect(a.x, 'bottom edge goes away').toBeLessThan(-3);
  expect(a.y, 'right edge goes away').toBeGreaterThan(3);

  await page.mouse.move(5, 450, { steps: 4 });
  await page.waitForTimeout(1500);
  a = await angles(page);
  expect(Math.abs(a.x) + Math.abs(a.y)).toBeLessThan(0.5);
  expect(a.lifted).toBe(false);
});

test('phone: the card leans against the tilt of the device', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['Galaxy S9+'] });
    const page = await ctx.newPage();
    /* Emulated phones can report a landscape screen angle for a portrait
       viewport. Real phones report 0 held upright; pin that here. */
    await page.addInitScript(() => {
      Object.defineProperty(screen.orientation, 'angle', { get: () => 0 });
    });
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const fire = (beta: number, gamma: number) =>
      page.evaluate(([b, g]) => {
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: g }));
      }, [beta, gamma]);

    await fire(60, 0); // how the reader is holding it: the resting pose
    for (let i = 0; i < 8; i++) {
      await fire(60, 12); // tip the right edge away
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(800);
    let a = await angles(page);
    expect(a.y, 'phone right edge away, card right edge comes forward').toBeLessThan(-3);

    for (let i = 0; i < 8; i++) {
      await fire(48, 0); // tip the top edge away
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(800);
    a = await angles(page);
    expect(a.x, 'phone top edge away, card top edge comes forward').toBeLessThan(-3);
    expect(Math.abs(a.y)).toBeLessThan(1.5);
  } finally {
    await browser.close();
  }
});

test('reduced motion: the card stays still', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const box = (await page.locator('[data-tilt-frame]').first().boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.1, { steps: 6 });
  await page.waitForTimeout(800);
  const a = await angles(page);
  expect(a.x).toBe(0);
  expect(a.y).toBe(0);
  expect(a.lifted).toBe(false);
  await ctx.close();
});

/* On a narrow window the hero banner is held to a short height, so the photo
   comes out narrower than its column. The card (and its shadow) must hug the
   photo, never fill the column beside it. */
for (const width of [390, 700, 900]) {
  test(`the card is exactly the photo's size at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    const sizes = await page.locator('[data-tilt-card]').evaluateAll((cards) =>
      cards.map((c) => {
        const img = c.querySelector('img');
        return img ? [(c as HTMLElement).offsetWidth, img.offsetWidth, (c as HTMLElement).offsetHeight, img.offsetHeight] : null;
      }),
    );
    for (const s of sizes) {
      if (!s) continue; // a far slide's photo is not loaded yet
      expect(Math.abs(s[0] - s[1]), 'card width matches photo').toBeLessThanOrEqual(1);
      expect(Math.abs(s[2] - s[3]), 'card height matches photo').toBeLessThanOrEqual(1);
    }
  });
}

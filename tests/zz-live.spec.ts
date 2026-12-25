import { test, expect, type Page } from '@playwright/test';

/* TEMPORARY: times the fade on the live site after the release. */
const LIVE = 'https://preqal.org';
async function time(page: Page, what: string, move: () => Promise<unknown>) {
  await page.evaluate(() => {
    const w = window as unknown as { __r?: string; __n?: number }; w.__r = undefined;
    const t0 = performance.now(); let g = 0, o = 0, n = 0;
    const go = () => {
      n++; const t = performance.now() - t0; const s = (document.querySelector('[data-colour-ripple="grey"]') as HTMLElement).style;
      if (!g && /grayscale\(1/.test(s.backdropFilter)) g = t;
      if (g && !o && /transparent/.test(s.maskImage)) o = t;
      if (o && s.display === 'none') { w.__r = `grey ${g | 0} opens ${o | 0} back ${t | 0} frames ${n}`; return; }
      if (t > 6000) { w.__r = `NEVER ${g | 0} ${o | 0}`; return; }
      requestAnimationFrame(go);
    }; requestAnimationFrame(go);
  });
  await move();
  await page.waitForFunction(() => (window as unknown as { __r?: string }).__r, undefined, { timeout: 9000 });
  const r = await page.evaluate(() => (window as unknown as { __r?: string }).__r);
  process.stdout.write(`@@live@@${what}: ${r}\n`);
  expect(r).not.toContain('NEVER');
  await page.waitForTimeout(900);
}
for (const [n, w, h] of [['computer', 1440, 900], ['phone', 390, 844]] as const) {
  test.only(`live ${n}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${LIVE}/`, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: /Decline/i }).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(1000);
    const count = await page.locator('main section.deck-slide').count();
    for (let i = 1; i < count; i++) await time(page, `${n} home ${i} to ${i + 1}`, () => page.keyboard.press('ArrowDown'));
    for (let i = count; i > 5; i--) await time(page, `${n} home ${i} to ${i - 1}`, () => page.keyboard.press('ArrowUp'));
    const nav = page.getByRole('navigation', { name: n === 'phone' ? 'Primary' : 'Main' });
    await time(page, `${n} Home to Templates`, () => nav.getByRole('link', { name: 'Templates' }).click());
    const t = await page.locator('main section.deck-slide').count();
    for (let i = 1; i < t; i++) await time(page, `${n} templates ${i} to ${i + 1}`, () => page.keyboard.press('ArrowDown'));
    await time(page, `${n} Templates to Home`, () => nav.getByRole('link', { name: 'Home' }).click());
    await time(page, `${n} Home to Templates again`, () => nav.getByRole('link', { name: 'Templates' }).click());
    await time(page, `${n} Templates to Contact`, () => page.keyboard.press('ArrowRight'));
    await time(page, `${n} contact 1 to 2`, () => page.keyboard.press('ArrowDown'));
    await time(page, `${n} Contact to Templates to Journal`, () => nav.getByRole('link', { name: 'Journal' }).click());
  });
}

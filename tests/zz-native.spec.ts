import { test, chromium, type Page } from '@playwright/test';
/* TEMPORARY: does the real browser's own pull to refresh work on our pages? */
const say = (s: string) => process.stdout.write(`${s}\n`);
type M = Window & { __here?: boolean };
async function tryPull(page: Page, path: string, how: string, y0: number, slides = 0) {
  await page.goto('http://localhost:3000' + path, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Decline/i }).click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(1200);
  for (let i = 0; i < slides; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1600); }
  await page.evaluate(() => { (window as M).__here = true; });
  const cdp = await page.context().newCDPSession(page);
  if (how === 'touch') {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: y0, id: 1 }] });
    for (let i = 1; i <= 30; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: y0 + i * 14, id: 1 }] }); await page.waitForTimeout(25); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await cdp.send('Input.synthesizeScrollGesture', { x: 200, y: y0, yDistance: 420, speed: 500, preventFling: true, gestureSourceType: 'touch' }).catch((e: Error) => say(`@@n@@ ${how} ${e.message}`));
  }
  await page.waitForTimeout(2500);
  const re = await page.evaluate(() => !(window as M).__here).catch(() => true);
  say(`@@n@@${path} slide=${slides} from=${y0} ${how} refreshed=${re}`);
}
for (const how of ['touch', 'synth']) {
  test(`native ${how}`, async () => {
    test.setTimeout(240_000);
    const b = await chromium.launch({ channel: 'chromium', args: ['--pull-to-refresh=1', '--touch-events=enabled'] });
    const page = await (await b.newContext({ viewport: { width: 412, height: 800 }, hasTouch: true })).newPage();
    try {
      for (const p of ['/privacy-policy/', '/blog/', '/no-such-page/', '/ace/']) await tryPull(page, p, how, 200);
      await tryPull(page, '/', how, 30);
      await tryPull(page, '/', how, 30, 2);
    } finally { await b.close(); }
  });
}

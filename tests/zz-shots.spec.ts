import { test, webkit, chromium } from '@playwright/test';
const S = { p360: [360, 740], p390: [390, 844], pc: [1440, 900] } as const;
test('shots', async () => {
  test.setTimeout(150_000);
  for (const [en, eng] of [['chrome', chromium], ['apple', webkit]] as const) {
    const b = await eng.launch();
    for (const [n, [width, height]] of Object.entries(S)) {
      const page = await b.newPage({ viewport: { width, height }, deviceScaleFactor: n === 'pc' ? 1 : 2 });
      await page.goto('http://localhost:3000/business-growth-assessment/');
      await page.getByRole('button', { name: /Decline/i }).click({ timeout: 4000 }).catch(() => {});
      await page.getByRole('button', { name: 'Start Assessment' }).first().click();
      await page.locator('iframe[title="reCAPTCHA"]').waitFor({ timeout: 15000 });
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: 'Request Quote' }).click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `zz-out/${en}-${n}-top.jpg`, type: 'jpeg', quality: 60 });
      await page.locator('#bga-modal').evaluate((e) => { e.scrollTop = e.scrollHeight; });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `zz-out/${en}-${n}-end.jpg`, type: 'jpeg', quality: 70 });
      await page.close();
    }
    await b.close();
  }
});

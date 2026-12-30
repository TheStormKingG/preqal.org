import { test, expect, webkit, chromium } from '@playwright/test';
const S = { p360: [360, 740], p390: [390, 844], pc: [1440, 900] } as const;
const BOX = 'iframe[title="reCAPTCHA"]';
for (const [en, eng] of [['chrome', chromium], ['apple', webkit]] as const) for (const [n, [width, height]] of Object.entries(S)) {
  test(`live ${en} ${n}`, async () => {
    test.setTimeout(400_000);
    const b = await eng.launch(); let seen = 0; const slow: number[] = []; let sent = 0;
    for (let i = 0; i < 12; i++) {
      const page = await b.newPage({ viewport: { width, height }, deviceScaleFactor: n === 'pc' ? 1 : 2 });
      await page.route(/api\.emailjs\.com|supabase\.co/, (r) => { if (r.request().method() === 'POST' && /email\/send|qualified_leads/.test(r.request().url())) sent++; return r.abort(); });
      if (i % 3 === 2) { // arrive by a menu-style move inside the site, from Contact, whose form loads the same script
        await page.goto('https://preqal.org/contact/'); await page.waitForTimeout(2500);
        await page.evaluate(() => { history.pushState({}, '', '/business-growth-assessment/'); dispatchEvent(new PopStateEvent('popstate')); });
      } else await page.goto('https://preqal.org/business-growth-assessment/');
      if (i % 3 === 1) await page.reload();
      await page.getByRole('button', { name: /Decline/i }).click({ timeout: 3000 }).catch(() => {});
      await page.getByRole('button', { name: 'Start Assessment' }).first().click();
      const t = Date.now();
      const box = page.locator('#bga-recaptcha ' + BOX);
      if (await box.waitFor({ timeout: 9000 }).then(() => true, () => false)) { seen++; slow.push(Date.now() - t); }
      if (i === 0) {
        await page.waitForTimeout(1500);
        console.log(`BOXTEXT ${en} ${n}:`, JSON.stringify(await page.frameLocator('#bga-recaptcha ' + BOX).locator('body').innerText()));
        await page.getByLabel('Company Name').fill('Test'); await page.getByLabel('Contact Person').fill('Test'); await page.getByLabel('Email Address').fill('test@example.com');
        await page.getByLabel('Team Size').selectOption('2-5'); await page.getByLabel('Number of Services').fill('2'); await page.getByLabel('Processes per Service').selectOption('1-3');
        await page.getByRole('button', { name: 'Request Quote' }).click();
        await expect(page.locator('#bga-recaptcha-err')).toHaveText('Complete the "I\'m not a robot" check.');
        const f = await page.evaluate((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); const d = document.querySelector<HTMLElement>('#bga-modal')!; const m = d.getBoundingClientRect(); return [r.left - m.left, m.right - r.right, d.scrollWidth - d.clientWidth]; }, '#bga-recaptcha ' + BOX);
        console.log(`FIT ${en} ${n}:`, f.join(' ')); expect(f[0]).toBeGreaterThanOrEqual(0); expect(f[1]).toBeGreaterThanOrEqual(0); expect(f[2]).toBeLessThanOrEqual(0);
        await page.locator('#bga-modal').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await page.waitForTimeout(700);
        await page.screenshot({ path: `zz-out/${en}-${n}.jpg`, type: 'jpeg', quality: 70 });
      }
      await page.close();
    }
    await b.close();
    console.log(`RESULT ${en} ${n}: box ${seen}/12, slowest ${Math.max(...slow)} ms, messages attempted ${sent}`);
    expect(seen).toBe(12); expect(sent).toBe(0);
  });
}

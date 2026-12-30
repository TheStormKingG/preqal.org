import { test, expect, webkit, type Page } from '@playwright/test';

/* The Business Growth Assessment asks "I'm not a robot" before it sends.
   Every request that would leave a message is caught here: nothing is sent. */
const SIZES = {
  'a small phone': { width: 360, height: 740 },
  'a phone': { width: 390, height: 844 },
  'a large phone': { width: 430, height: 932 },
  'a computer': { width: 1440, height: 900 },
} as const;

const ROBOT = 'iframe[title="reCAPTCHA"]';

/* The test server has no settings, and without them this page cannot start.
   They are handed to this page alone, as its code arrives, so every other test
   runs as before. The robot key is Google's public test key: it draws the real
   box and always passes. */
const SETTINGS = {
  VITE_SUPABASE_URL: 'https://supabase.invalid',
  VITE_SUPABASE_ANON_KEY: 'test',
  VITE_RECAPTCHA_SITE_KEY: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
};
async function giveSettings(page: Page) {
  await page.route(/\/(?:pages\/BusinessGrowthAssessment\.tsx|lib\/supabaseClient\.ts)(?:\?|$)/, async (route) => {
    const response = await route.fetch();
    const code = await response.text();
    expect(code, 'the server still writes its settings into the page this way').toContain('import.meta.env = {');
    await route.fulfill({
      response,
      body: code.replace('import.meta.env = {', `import.meta.env = {${JSON.stringify(SETTINGS).slice(1, -1)},`),
    });
  });
}

async function openForm(page: Page, size: { width: number; height: number }, blockGoogle = false) {
  const sent: string[] = [];
  await giveSettings(page);
  await page.route(/api\.emailjs\.com|supabase\.invalid/, (route) => {
    const r = route.request();
    if (r.method() === 'POST' && /email\/send|qualified_leads/.test(r.url())) sent.push(r.url());
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: 'OK' });
  });
  if (blockGoogle) await page.route(/\/recaptcha\//, (route) => route.abort());
  await page.setViewportSize(size);
  await page.goto('http://localhost:3000/business-growth-assessment/');
  await page.getByRole('button', { name: /Decline/i }).click({ timeout: 4000 }).catch(() => {});
  await page.getByRole('button', { name: 'Start Assessment' }).first().click();
  await expect(page.locator('#bga-modal')).toBeVisible();
  return sent;
}

async function fill(page: Page) {
  await page.getByLabel('Company Name').fill('Test Company');
  await page.getByLabel('Contact Person').fill('Test Person');
  await page.getByLabel('Email Address').fill('test@example.com');
  await page.getByLabel('Team Size').selectOption('2-5');
  await page.getByLabel('Number of Services').fill('2');
  await page.getByLabel('Processes per Service').selectOption('1-3');
}

const send = (page: Page) => page.getByRole('button', { name: 'Request Quote' }).click();

async function wholeCheck(page: Page, size: { width: number; height: number }) {
  const sent = await openForm(page, size);
  const box = page.locator(ROBOT);
  await expect(box).toBeVisible({ timeout: 15_000 });
  await box.scrollIntoViewIfNeeded();
  const fit = await page.evaluate((sel) => {
    const b = document.querySelector(sel)!.getBoundingClientRect();
    const d = document.querySelector<HTMLElement>('#bga-modal')!;
    const m = d.getBoundingClientRect();
    return { left: b.left - m.left, right: m.right - b.right, sideways: d.scrollWidth - d.clientWidth };
  }, ROBOT);
  expect(fit.left, 'the box stays inside the form on the left').toBeGreaterThanOrEqual(0);
  expect(fit.right, 'and on the right').toBeGreaterThanOrEqual(0);
  expect(fit.sideways, 'the form does not scroll sideways').toBeLessThanOrEqual(0);

  await fill(page);
  await send(page);
  await expect(page.locator('#bga-recaptcha-err')).toHaveText('Complete the "I\'m not a robot" check.');
  await expect(page.locator('#bga-recaptcha')).toBeFocused();
  await page.waitForTimeout(500);
  expect(sent, 'nothing leaves without the check').toEqual([]);

  await page.frameLocator(ROBOT).locator('#recaptcha-anchor').click();
  await expect(page.locator('#bga-recaptcha-err')).toHaveCount(0, { timeout: 15_000 });
  await send(page);
  await expect(page.getByText('Assessment Received')).toBeVisible();
  expect(sent.length, 'with the check done, the form sends').toBeGreaterThan(0);
}

for (const [name, size] of Object.entries(SIZES)) {
  test(`the assessment sends only after the robot check, on ${name}`, async ({ page }) => {
    test.setTimeout(60_000);
    await wholeCheck(page, size);
  });
}

test('the assessment sends only after the robot check, on Apple phones and computers', async () => {
  test.setTimeout(120_000);
  const browser = await webkit.launch();
  try {
    for (const size of [SIZES['a phone'], SIZES['a computer']]) {
      const page = await browser.newPage();
      await wholeCheck(page, size);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('the robot box comes back each time the assessment is opened', async ({ page }) => {
  test.setTimeout(60_000);
  await openForm(page, SIZES['a phone']);
  for (let i = 0; i < 3; i++) {
    await expect(page.locator(ROBOT)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Close assessment modal' }).click();
    await expect(page.locator('#bga-modal')).toHaveCount(0);
    await page.getByRole('button', { name: 'Start Assessment' }).first().click();
  }
  await expect(page.locator(ROBOT)).toBeVisible({ timeout: 15_000 });
});

test('an empty assessment points at the first missing field, not at the robot box', async ({ page }) => {
  await openForm(page, SIZES['a phone']);
  await send(page);
  await expect(page.getByLabel('Company Name')).toBeFocused();
  await expect(page.locator('#bga-recaptcha-err')).toBeVisible();
});

test('with Google blocked, the assessment says so and gives another way to reach us', async ({ page }) => {
  const sent = await openForm(page, SIZES['a phone'], true);
  await fill(page);
  await send(page);
  await expect(page.locator('#bga-recaptcha-err')).toContainText('has not loaded yet');
  await expect(page.locator('#bga-recaptcha-err')).toContainText('info@preqal.org');
  expect(sent).toEqual([]);
});

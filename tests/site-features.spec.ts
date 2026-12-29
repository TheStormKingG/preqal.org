import { test, expect, type Page } from '@playwright/test';

/* The things a visitor can reach for on any page: search, questions that open,
   the way back to the top, copying, printing, and a form that says plainly
   what happened. No test here sends anything: the mail service and the
   database are answered from this file. */

const BASE = 'http://localhost:3000';
const PHONE = { width: 390, height: 844 };
const COMPUTER = { width: 1440, height: 900 };

async function open(page: Page, path: string, size = COMPUTER) {
  await page.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
  await page.setViewportSize(size);
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
}
const at = (page: Page) => new URL(page.url()).pathname;
const slide = (page: Page) => page.locator('[data-deck]').getAttribute('data-deck');

for (const [size, vp] of [['phone', PHONE], ['computer', COMPUTER]] as const) {
  test(`search finds a page and opens it @${size}`, async ({ page }) => {
    await open(page, '/', vp);
    await page.getByRole('button', { name: 'Search the site' }).click();
    const box = page.getByRole('dialog', { name: 'Search the site' });
    const field = box.getByRole('searchbox');
    await expect(field).toBeFocused();
    await expect(box.getByRole('link', { name: /All services/ }), 'the way to every part of the site').toBeVisible();

    await field.fill('haccp');
    await expect(box.locator('[data-result]').first()).toContainText('HACCP');
    await field.fill('zzzz');
    await expect(box.getByText(/Nothing found/).last()).toBeVisible();

    await field.fill('development bank loan');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/guides/guyana-development-bank-loan/');
    await expect(box).toBeHidden();
  });
}

test('the search box keeps its keys to itself, and gives the page back', async ({ page }) => {
  await open(page, '/');
  await page.keyboard.press('/');
  const box = page.getByRole('dialog', { name: 'Search the site' });
  await expect(box.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  expect(await slide(page), 'the slides behind stay put').toBe('0');
  expect(at(page)).toBe('/');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(page.getByRole('button', { name: 'Search the site' })).toBeFocused();
});

test('the top bar fits at every width with the search button in it', async ({ page }) => {
  await open(page, '/blog/', { width: 320, height: 640 });
  for (const width of [320, 360, 375, 390, 430, 768, 820, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(250);
    const over = await page.evaluate(() => {
      const kids = [...document.querySelectorAll<HTMLElement>('header a, header button')].filter((e) => e.getClientRects().length);
      const boxes = kids.map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
      return { right: Math.max(...boxes.map((b) => b.right)) - window.innerWidth, clash: boxes.some((b, i) => i > 0 && b.left < boxes[i - 1].right - 1) };
    });
    expect(over.right, `${width}px: nothing past the edge`).toBeLessThanOrEqual(0);
    expect(over.clash, `${width}px: nothing on top of anything`).toBe(false);
  }
});

test('questions open and close, on a service, a guide and a post', async ({ page }) => {
  for (const path of ['/services/risk-scan/', '/guides/haccp-certification-guyana/', '/blog/gys-901-or-iso-9001/']) {
    await open(page, path, PHONE);
    const q = page.locator('main button[aria-controls][aria-expanded]');
    const answer = (i: number) => page.locator('.faq-answer').nth(i);
    await expect(q.nth(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(answer(1)).toBeHidden();
    await q.nth(1).click();
    await expect(answer(1)).toBeVisible();
    await expect.poll(() => answer(1).evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThan(40);
    await q.nth(1).click();
    await expect(answer(1)).toBeHidden();
  }
});

test('a long page shows how far you are and takes you back up', async ({ page }) => {
  await open(page, '/guides/iso-9001-cost-guyana/', PHONE);
  const line = () => page.locator('[data-read-line]').evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e).transform).a);
  expect(await line()).toBeLessThan(0.02);
  await page.evaluate(() => window.scrollTo(0, 3000));
  await expect.poll(line).toBeGreaterThan(0.2);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(line).toBe(1);
  const round = page.locator('button[title="Back to top"]');
  await expect(round, 'the footer has its own').toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 3400));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollBy(0, 200));
  await page.waitForTimeout(300);
  await expect(round, 'not over the words on the way down').toBeHidden();
  await page.evaluate(() => window.scrollBy(0, -80));
  await expect(round).toBeVisible();
  await page.waitForTimeout(500);
  // Clear of the tab bar under it.
  const [b, bar] = [await page.locator('button[title="Back to top"]').boundingBox(), await page.locator('nav[aria-label="Primary"]').boundingBox()];
  expect(b!.y + b!.height).toBeLessThanOrEqual(bar!.y);
  await round.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('button[title="Back to top"]')).toBeHidden();
});

test('the last slide leads back to the first', async ({ page }) => {
  await open(page, '/resources/', PHONE);
  await page.keyboard.press('End');
  await page.waitForTimeout(1600);
  expect(Number(await slide(page))).toBeGreaterThan(5);
  await page.getByRole('button', { name: 'Back to top' }).click();
  await expect.poll(() => slide(page)).toBe('0');
});

test('copying a link and the phone number', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await open(page, '/blog/gys-901-or-iso-9001/');
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://preqal.org/blog/gys-901-or-iso-9001/');
  await page.getByRole('button', { name: 'Copy the phone number' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('+592 633 5874');
});

test('a guide says when its words last changed', async ({ page }) => {
  await open(page, '/guides/guyana-development-bank-loan/');
  await expect(page.locator('main article time')).toHaveAttribute('datetime', '2026-12-22');
  await expect(page.locator('main article')).toContainText('Last updated 22 December 2026');
});

test('a page slow to arrive shows that it is on its way', async ({ page }) => {
  await open(page, '/');
  await page.route(/pages\/PrivacyPolicy/, async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); });
  await page.keyboard.press('End');
  await page.waitForTimeout(1600);
  await page.locator('footer').getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page.getByText('Opening the page')).toBeVisible({ timeout: 2400 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Privacy/, { timeout: 8000 });
  await expect(page.getByText('Opening the page')).toHaveCount(0);
});

test('on paper every answer and every slide is there, and the bars are not', async ({ page }) => {
  await open(page, '/services/risk-scan/');
  await page.emulateMedia({ media: 'print' });
  const seen = await page.evaluate(() => ({
    answers: [...document.querySelectorAll<HTMLElement>('.faq-answer')].every((e) => e.getBoundingClientRect().height > 20 && getComputedStyle(e).visibility === 'visible'),
    faded: [...document.querySelectorAll<HTMLElement>('main [style*="opacity"]')].filter((e) => getComputedStyle(e).opacity !== '1').length,
    bars: [...document.querySelectorAll<HTMLElement>('nav[aria-label="Primary"], header button, [data-read-line]')].filter((e) => e.getClientRects().length).length,
  }));
  expect(seen).toEqual({ answers: true, faded: 0, bars: 0 });

  await page.emulateMedia({ media: 'screen' });
  await open(page, '/resources/');
  await page.emulateMedia({ media: 'print' });
  const cards = await page.locator('[data-template-card]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(cards.length).toBe(6);
  expect([...cards].sort((a, b) => a - b), 'one under the other').toEqual(cards);
  expect(new Set(cards).size).toBe(6);
});

/* ── Forms ── */
const fill = async (page: Page) => {
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1500);
  await page.locator('[name="first_name"]').fill('Test');
  await page.locator('[name="last_name"]').fill('Person');
  await page.locator('[name="email"]').fill('test@example.com');
  await page.locator('[name="company"]').fill('Example');
  await page.locator('[name="job_title"]').selectOption({ index: 1 });
  await page.locator('[name="most_pressing_quality_problem"]').selectOption({ index: 1 });
  await page.locator('#contact-privacy').check();
  await page.locator('#contact-terms').check();
};

test('the contact form asks for a phone number, not only a country code', async ({ page }) => {
  await page.route('https://api.emailjs.com/**', (r) => r.abort());
  await open(page, '/contact/');
  await fill(page);
  await page.getByRole('button', { name: /Send Message/ }).click();
  await expect(page.locator('#contact-phone-error')).toHaveText('Enter your phone number.');
});

test('the contact form says plainly when a message did not go, and when it did', async ({ page }) => {
  let answer = 500;
  await page.route('https://api.emailjs.com/**', (r) => r.fulfill({ status: answer, body: answer === 200 ? 'OK' : 'no' }));
  await open(page, '/contact/');
  await fill(page);
  const phone = page.locator('#contact-phone');
  await phone.click();
  await phone.press('End');
  await phone.pressSequentially('6000000', { delay: 30 });
  await expect(phone).toHaveValue(/600.?0000/);
  await page.getByRole('button', { name: /Send Message/ }).click();
  await expect(page.locator('form p.text-red-700')).toHaveCount(0);
  const alert = page.getByRole('alert').last();
  await expect(alert).toContainText('did not send');
  await expect(alert.getByRole('link', { name: 'info@preqal.org' })).toBeVisible();
  await expect(page.locator('[name="first_name"]'), 'nothing typed is lost').toHaveValue('Test');
  answer = 200;
  await page.getByRole('button', { name: /Send Message/ }).click();
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
});

test('the dashboard sign-in can show the password', async ({ page }) => {
  await page.route('https://gndcjmxxgtnoidxgcdnx.supabase.co/**', (r) => r.abort());
  await page.goto(`${BASE}/admin-dashboard.html`);
  const box = page.locator('#login-password');
  await expect(box).toBeVisible({ timeout: 8000 });
  await box.fill('not-a-real-one');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(box).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(box).toHaveAttribute('type', 'password');
  await page.locator('#login-email').fill('test@example.com');
  await page.getByRole('button', { name: 'Show password' }).click();
  await page.locator('#login-btn').click();
  await expect(box, 'hidden again before it is sent').toHaveAttribute('type', 'password');
  await expect(page.locator('#login-error')).toContainText('did not answer');
});

test('a client can finish the onboarding form', async ({ page }) => {
  let saved: { p_token?: string } | null = null;
  const token = '00000000-0000-4000-8000-000000000000';
  await page.route('https://api.emailjs.com/**', (r) => r.fulfill({ status: 200, body: 'OK' }));
  await page.route('https://gndcjmxxgtnoidxgcdnx.supabase.co/**', async (r) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers });
    if (r.request().url().includes('get_lead_by_token')) return r.fulfill({ headers, json: [{ company_name: 'Example Ltd', email: 'test@example.com', contact_person: 'Test Person' }] });
    if (r.request().url().includes('complete_client_onboarding')) saved = r.request().postDataJSON();
    return r.fulfill({ headers, json: null });
  });
  await page.goto(`${BASE}/client-onboarding.html?token=${token}`);
  await expect(page.locator('#screen-form')).toBeVisible({ timeout: 8000 });
  for (const name of ['address', 'company_reg', 'rep_name', 'rep_id_passport', 'phone']) await page.locator(`[name="${name}"]`).fill('Example');
  await page.locator('[name="kickoff_meeting_date"]').fill('2027-01-20');
  await page.locator('#btn-submit').click();
  await expect(page.locator('#screen-success')).toBeVisible();
  expect(saved!.p_token).toBe(token);
});

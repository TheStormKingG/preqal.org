import { test, expect, type Page } from '@playwright/test';

/* Slide one reads: the headline, the picture, the promise the picture makes,
   and the one move it asks for. The call to action closes the headline from lg
   up and follows the promise on a phone, because that is where each layout
   leaves the eye. */

async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  const decline = page.getByRole('button', { name: /Decline/i });
  await decline.click({ timeout: 2500 }).catch(() => {});
  await decline.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

const promise = (page: Page) => page.getByText('Picture your business winning a big contract.');
const heroImage = (page: Page) => page.getByRole('img', { name: /Business leader/i });
const cta = (page: Page) => page.getByRole('link', { name: /Tell us about your business/i });
const lookAround = (page: Page) => page.getByRole('button', { name: /See how it works/i });
const storyLine = (page: Page) => page.getByText('Yours is next.');

for (const [name, w, h] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
  test(`the promise sits directly under the hero image — ${name}`, async ({ page }) => {
    await open(page, w, h);
    await expect(promise(page)).toBeVisible();

    const [line, image] = await Promise.all([promise(page).boundingBox(), heroImage(page).boundingBox()]);
    expect(line!.y, 'below the image, not beside it').toBeGreaterThanOrEqual(image!.y + image!.height - 2);
    expect(line!.y - (image!.y + image!.height), 'and directly under it, not adrift').toBeLessThan(60);

    // Centred on the same column the image occupies.
    const lineMid = line!.x + line!.width / 2;
    const imageMid = image!.x + image!.width / 2;
    expect(Math.abs(lineMid - imageMid)).toBeLessThan(40);
  });
}

/* A visitor who has never heard of Preqal has to learn what it does without
   scrolling, so the headline itself is the offer. It never says
   "certification": Preqal sets the system up, an accredited body certifies. */
for (const [name, w, h] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
  test(`the headline states the offer — ${name}`, async ({ page }) => {
    await open(page, w, h);
    const h1 = page.locator('h1');
    await expect(h1).toHaveText('ISO 9001 systems and bank-ready business plans for small businesses in Guyana.');
    await expect(h1).not.toContainText(/certif/i);
    const box = await h1.boundingBox();
    expect(box!.y + box!.height, 'inside the first screen').toBeLessThan(h);
    const story = await storyLine(page).boundingBox();
    expect(story!.y, 'the story line follows the headline').toBeGreaterThanOrEqual(box!.y + box!.height - 2);
  });
}

/* The hero's one action opens WhatsApp with its own first message, so hero
   taps can be counted apart from the header button, and it shows on the first
   phone screen, above the picture, clear of the cookie bar. */
for (const [name, w, h] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
  test(`the WhatsApp button closes the headline — ${name}`, async ({ page }) => {
    await open(page, w, h);
    await expect(cta(page)).toBeVisible();
    const link = await cta(page).getAttribute('href');
    expect(link).toContain('wa.me/5926335874');
    expect(decodeURIComponent(link!)).toContain('I found Preqal on your website');
    expect(decodeURIComponent(link!), 'it promises nothing free').not.toMatch(/free/i);
    const [button, story, image] = await Promise.all([
      cta(page).boundingBox(),
      storyLine(page).boundingBox(),
      heroImage(page).boundingBox(),
    ]);
    expect(button!.y, 'under the story line').toBeGreaterThanOrEqual(story!.y + story!.height - 2);
    expect(button!.y + button!.height, 'on the first screen').toBeLessThan(h);
    if (name === 'phone') expect(button!.y, 'above the picture on a phone').toBeLessThan(image!.y);
    else expect(button!.x, 'in the copy column, left of the image').toBeLessThan(image!.x);
  });
}

test('the quiet link still opens the journey', async ({ page }) => {
  await open(page, 390, 844);
  await lookAround(page).click();
  await page.waitForTimeout(1400);
  expect(
    await page.evaluate(() =>
      document.querySelector('main section[aria-hidden="false"]')?.getAttribute('aria-label') ?? '',
    ),
  ).toContain('Phase 01');
});

test('the cookie notice is a thin bar on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  const bar = page.getByRole('dialog', { name: 'Cookie consent' });
  await expect(bar).toBeVisible({ timeout: 5000 });
  const box = await bar.boundingBox();
  expect(box!.height, 'one thin bar, not a card').toBeLessThan(70);
  expect(box!.y + box!.height, 'pinned to the bottom edge').toBeGreaterThan(840);
  const button = await cta(page).boundingBox();
  expect(button!.y + button!.height, 'the hero button stays clear of it').toBeLessThan(box!.y);
});

/* Narrower phones wrap the sentence onto a third line, so the bar is measured
   there too. The buttons keep a 44px tap height at every phone width. */
for (const width of [360, 375, 390]) {
  test(`the cookie notice stays thin and easy to tap at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    const bar = page.getByRole('dialog', { name: 'Cookie consent' });
    await expect(bar).toBeVisible({ timeout: 5000 });
    expect((await bar.boundingBox())!.height, 'one thin bar, not a card').toBeLessThan(70);
    for (const name of ['Accept', 'Decline']) {
      const button = await bar.getByRole('button', { name }).boundingBox();
      expect(button!.height, `${name} is easy to tap`).toBeGreaterThanOrEqual(44);
    }
  });
}

test('the retired story heading is gone from both views', async ({ page }) => {
  for (const [w, h] of [[390, 844], [1440, 900]] as const) {
    await open(page, w, h);
    await expect(page.getByText('This story is')).toHaveCount(0);
    await expect(page.getByText('about you.')).toHaveCount(0);
    await expect(page.getByText('Picture your product on a shelf')).toHaveCount(0);
  }
});

/* The proof band and the closing card were each carrying a label that only
   announced what the reader could already see. The two numbers now do the
   work, so they are half again as large as the body around them. */
const toProof = async (page: Page) => {
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(650);
  }
  await page.waitForTimeout(900);
  expect(
    await page.evaluate(() =>
      document.querySelector('main section[aria-hidden="false"]')?.getAttribute('aria-label') ?? '',
    ),
  ).toContain('Proof');
};

test('the proof band is down to its claim and its numbers', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 1440, 900);
  await toProof(page);

  await expect(page.getByText('Others have walked this road')).toHaveCount(0);
  await expect(page.getByText('Your Phase 01 starts here')).toHaveCount(0);
  await expect(page.getByText('Expect no pressure')).toHaveCount(0);
  await expect(page.getByText('passed audits against ISO 9001')).toHaveCount(0);
  await expect(page.getByText('Each one set up international standards.')).toBeVisible();

  // The numbers stand half again as tall as the line they sit beside.
  const stat = await page.getByText('5', { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const body = await page
    .getByText('Each one set up international standards.')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(stat / body, 'the stat dwarfs the body copy').toBeGreaterThan(3);
  expect(stat, 'and is 1.5x what it was (48px)').toBeCloseTo(72, 0);

  const label = await page.getByText(/days to see/).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(label, 'its caption grew with it (was 12px)').toBeCloseTo(18, 0);
});

test('the proof band stands the claim beside the numbers on a phone', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 390, 844);
  await toProof(page);

  const claim = await page.getByText('Each one set up international standards.').boundingBox();
  const stat = await page.getByText('5', { exact: true }).boundingBox();
  const nine = await page.getByText('9', { exact: true }).boundingBox();

  expect(stat!.x, 'the numbers sit to the right of the claim').toBeGreaterThan(claim!.x + claim!.width - 4);
  expect(nine!.y, 'and stack, rather than sitting side by side').toBeGreaterThan(stat!.y + stat!.height - 4);

  // The hairline rule between the two columns.
  // pass rate -> its stat block -> the column that carries the rule
  const rule = await page
    .getByText(/days to see/)
    .evaluate((el) => parseFloat(getComputedStyle(el.parentElement!.parentElement as HTMLElement).borderLeftWidth));
  expect(rule, 'a rule divides them').toBeGreaterThan(0);
  expect(rule, 'and it stays a hairline').toBeLessThanOrEqual(2);
});

test('desktop keeps the numbers side by side and undivided', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 1440, 900);
  await toProof(page);

  const stat = await page.getByText('5', { exact: true }).boundingBox();
  const nine = await page.getByText('9', { exact: true }).boundingBox();
  expect(nine!.x, 'side by side').toBeGreaterThan(stat!.x + stat!.width - 4);
  expect(Math.abs(nine!.y - stat!.y), 'on the same line').toBeLessThan(8);

  const rule = await page
    .getByText(/days to see/)
    .evaluate((el) => parseFloat(getComputedStyle(el.parentElement!.parentElement as HTMLElement).borderLeftWidth));
  expect(rule, 'no rule on desktop').toBe(0);
});

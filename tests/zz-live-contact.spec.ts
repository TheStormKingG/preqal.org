import { test, chromium, webkit } from '@playwright/test';
/* TEMPORARY, read only: does the "I'm not a robot" box come up on Contact? Nothing is filled in or sent. */
const say = (s: string) => process.stdout.write(`${s}\n`);
test('contact box', async ({ request }) => {
  test.setTimeout(400_000);
  const html = await (await request.get('https://preqal.org/contact/')).text();
  say(`@@note@@html ${html.length} scripts ${JSON.stringify(html.match(/<script[^>]*(recaptcha|gstatic)[^>]*>/g))} frames ${JSON.stringify(html.match(/<iframe[^>]*>/g))?.slice(0, 600)}`);
  for (const p of ['/', '/blog/', '/resources/']) { const h = await (await request.get(`https://preqal.org${p}`)).text(); say(`@@note@@html ${p} ${JSON.stringify(h.match(/<script[^>]*(recaptcha|gstatic)[^>]*>/g))}`); }
  for (const engine of ['Android', 'Apple']) {
    const b = await (engine === 'Android' ? chromium : webkit).launch();
    for (let i = 0; i < 8; i++) for (const via of ['direct', 'menu']) {
      const ctx = await b.newContext({ viewport: i % 2 ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
      const page = await ctx.newPage(); const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 60)));
      await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
      await page.goto(via === 'direct' ? 'https://preqal.org/contact/' : 'https://preqal.org/', { waitUntil: 'load' });
      if (via === 'menu') { await page.waitForTimeout(1000); await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).first().click().catch(() => errs.push('no menu')); }
      await page.waitForTimeout(5000);
      say(`@@note@@${engine} ${via} ${i} box=${await page.locator('main iframe[src*="recaptcha"]').count()} tags=${await page.locator('script[src*="recaptcha/api.js"], script[src*="recaptcha/enterprise.js"]').count()} ${errs.join('|')}`);
      await ctx.close();
    }
    await b.close();
  }
});

import { test, chromium, webkit } from '@playwright/test';
/* TEMPORARY: how the live Contact page fills in after it opens, beside two other pages. Nothing is ticked, typed or sent. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
for (const engine of ['Chrome', 'Safari'] as const) test(`fill ${engine}`, async () => {
  test.setTimeout(400_000);
  const b = await (engine === 'Chrome' ? chromium : webkit).launch();
  for (const path of ['/contact/', '/services/', '/resources/']) for (let i = 0; i < 5; i++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('preqal-analytics-consent', 'denied');
      const w = window as unknown as { __t: string[] }; w.__t = []; let last = '';
      setInterval(() => { const m = document.querySelector('main'); const h = m?.querySelector('h1');
        const o = h ? (() => { let e: Element | null = h, v = 1; while (e) { v *= +getComputedStyle(e).opacity; e = e.parentElement; } return v; })() : -1;
        const s = `main ${!!m} text ${m?.innerText.trim().length ?? -1} raw ${m?.textContent?.trim().length ?? -1} h1 ${!!h} seen ${o > 0.9 ? 1 : o < 0 ? 'none' : o > 0.05 ? 'part' : 0} vis ${h ? getComputedStyle(h).visibility : '-'}`;
        if (s !== last) { last = s; w.__t.push(`${Math.round(performance.now())}: ${s}`); } }, 30);
    });
    await page.goto(`https://preqal.org${path}`, { waitUntil: 'load' }); const at = await page.evaluate(() => Math.round(performance.now()));
    if (i === 0 && path === '/contact/') { await page.waitForTimeout(1200); out(`${engine}-1200.png`, await page.screenshot()); await page.waitForTimeout(3000); out(`${engine}-4200.png`, await page.screenshot()); } else await page.waitForTimeout(4000);
    say(`@@note@@${engine} ${path} load ${at} | ${(await page.evaluate(() => (window as unknown as { __t: string[] }).__t)).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
});

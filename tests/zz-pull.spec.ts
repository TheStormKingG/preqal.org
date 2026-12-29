import { test, chromium, webkit, devices } from '@playwright/test';
const say = (s: string) => process.stdout.write(`${s}\n`);
for (const engine of ['Apple', 'Android']) for (const path of ['/business-growth-assessment/', '/services/', '/privacy-policy/']) test(`diag ${engine} ${path}`, async () => {
  test.setTimeout(120000);
  const b = await (engine === 'Android' ? chromium : webkit).launch({ args: [] });
  const page = await (await b.newContext({ ...devices[engine === 'Android' ? 'Galaxy S9+' : 'iPhone 13'] })).newPage();
  let navs = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; }); page.on('pageerror', (e) => say(`@@note@@${engine} ${path} pageerror ${e.message.slice(0, 200)}`));
  await page.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
  for (let k = 0; k < 3; k++) {
    await page.goto('https://preqal.org' + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
    const n0 = navs; const t0 = Date.now(); const log: string[] = [];
    await page.evaluate(() => {
      document.querySelector('.page-transition')!.setAttribute('data-before', '');
      const fire = (type: string, y: number) => { const t = document.elementFromPoint(200, 200)!; const e = new Event(type, { bubbles: true, cancelable: true }); const pt = { clientX: 200, clientY: y, identifier: 1, target: t }; const l = type === 'touchend' ? [] : [pt]; Object.assign(e, {}); Object.defineProperty(e, 'touches', { value: l }); Object.defineProperty(e, 'targetTouches', { value: l }); Object.defineProperty(e, 'changedTouches', { value: [pt] }); t.dispatchEvent(e); };
      return new Promise<void>((ok) => { fire('touchstart', 200); let i = 0; const id = setInterval(() => { i++; fire('touchmove', 200 + i * 12); if (i === 20) { clearInterval(id); fire('touchend', 440); ok(); } }, 22); });
    });
    for (let i = 0; i < 45; i++) {
      const s = await page.evaluate(() => `${document.getElementById('main')?.style.translate || 'closed'} ${document.querySelector('[data-before]') ? 'old' : 'fresh'} ${document.querySelector('#main .page-transition > :not([data-page-loading])') ? 'content' : 'none'} ${document.querySelector('[data-page-loading]') ? 'loading' : ''} [${document.documentElement.className}] fails=${document.body.innerText.includes('Could not refresh')}`).catch(() => 'navigating');
      if (!log.length || !log[log.length - 1].endsWith(s)) log.push(`${Date.now() - t0} n${navs - n0} ${s}`);
      await page.waitForTimeout(180);
    }
    say(`@@note@@${engine} ${path} #${k} ${JSON.stringify(log)}`);
  }
  await b.close();
});

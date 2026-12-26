import { test, expect, chromium, webkit, devices } from '@playwright/test';
const B = 'https://preqal.org';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
test.describe.configure({ mode: 'serial' });
test.only('journal picture and the assessment page', async () => {
  test.setTimeout(400_000);
  const c = await chromium.launch(); const p = await c.newPage({ viewport: { width: 1440, height: 900 } });
  await p.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
  p.on('response', (r) => { if (r.status() >= 400) say(`@@n@@ ${r.status()} ${r.url()}`); });
  await p.goto(`${B}/blog/`, { waitUntil: 'load' });
  for (const ms of [500, 1000, 3000]) { await p.waitForTimeout(ms); say(`@@n@@ after ${ms} ${JSON.stringify(await p.evaluate(() => Array.from(document.images).filter((i) => i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().width > 0).map((i) => [i.complete, i.naturalWidth, i.loading, i.currentSrc.split('/').slice(-2).join('/'), Math.round(i.getBoundingClientRect().top)])))}`); }
  out('journal-computer.jpg', await p.screenshot({ type: 'jpeg', quality: 80 })); await c.close();
  for (const engine of ['Android', 'Apple']) for (const path of ['/business-growth-assessment/', '/privacy-policy/']) for (const rep of [1, 2]) {
    const b = await (engine === 'Android' ? chromium : webkit).launch();
    const ctx = await b.newContext({ ...devices[engine === 'Android' ? 'Galaxy S9+' : 'iPhone 13'] }); const page = await ctx.newPage();
    await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
    await page.goto(B + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    const g = await page.evaluate(async () => {
      document.querySelector('.page-transition')!.setAttribute('data-before', '');
      const log: (string | number)[][] = []; const t0 = performance.now(); let n = 0; let last = ''; let stop = false;
      const look = () => { n++; const m = document.getElementById('main')!.style.translate; const f = !document.querySelector('[data-before]'); const grey = getComputedStyle(document.querySelector('[data-pull-grey]')!).display; const k = `${Math.round(parseFloat(m.split(' ')[1] ?? '0') / 11)} ${f} ${grey}`; if (k !== last) { log.push([Math.round(performance.now() - t0), k]); last = k; } if (!stop) requestAnimationFrame(look); }; look();
      const el = document.elementFromPoint(200, 200) || document.body;
      const f = (t: string, y: number) => { const e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); el.dispatchEvent(e); };
      f('start', 200); for (let i = 1; i <= 16; i++) { await new Promise((r) => setTimeout(r, 30)); f('move', 200 + i * 15); } f('end', 440); log.push([Math.round(performance.now() - t0), 'LIFT']);
      await new Promise((r) => setTimeout(r, 12000)); stop = true; log.push(['frames per second', +(n / 12.5).toFixed(1)]); return log;
    });
    say(`@@n@@ ${engine} ${path} ${rep} ${JSON.stringify(g)}`); expect(true).toBe(true);
    await b.close();
  }
});

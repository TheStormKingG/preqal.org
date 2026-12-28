import { test, type Page } from '@playwright/test';
/* TEMPORARY: sizes and pictures, before (live site) and after. Not for master. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const SITES = [['after', 'http://localhost:3000']] as const;
const SIZES = [[1440, 900], [1280, 800], [1366, 700], [1024, 768], [1920, 1080], [768, 1024], [390, 844], [375, 812], [375, 667], [375, 620], [430, 740]] as const;
const SHOTS = new Set(['1440', '1024', '768', '390', '375']);
test.describe.configure({ mode: 'parallel' });
const open = async (page: Page, url: string) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForSelector('[data-deck]'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500); };
for (const [which, B] of SITES) for (const [w, h] of SIZES) for (const path of ['resources', 'contact']) {
  test(`${which} ${path} ${w}x${h}`, async ({ browser }) => {
    test.setTimeout(120000);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1 });
    await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); } catch { /* none */ } });
    const page = await ctx.newPage();
    await open(page, `${B}/${path}/`);
    const n = await page.locator('.deck-slide').count();
    for (let i = 0; i < n; i++) {
      if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1900); }
      const idx = await page.locator('[data-deck]').getAttribute('data-deck');
      const m = await page.evaluate((k) => {
        const sec = document.querySelectorAll('.deck-slide')[k] as HTMLElement; const sr = sec.getBoundingClientRect(); const cs = getComputedStyle(sec); const root = sec.querySelector('.deck-fit') ?? sec;
        const top = sr.top + parseFloat(cs.paddingTop), bot = sr.bottom - parseFloat(cs.paddingBottom); let a = 1e9, b = -1e9, l = 1e9, r = -1e9;
        [root, ...root.querySelectorAll('*')].forEach((e) => { const q = e.getBoundingClientRect(); if ((!q.width && !q.height) || getComputedStyle(e).pointerEvents === 'none') return; a = Math.min(a, q.top); b = Math.max(b, q.bottom); l = Math.min(l, q.left); r = Math.max(r, q.right); });
        const cards = Array.from(sec.querySelectorAll('a[download]')).map((x) => x.closest('.rounded-2xl') as HTMLElement).filter((c, j, s) => c && s.indexOf(c) === j).map((c) => { const q = c.getBoundingClientRect(); return { layout: `${c.offsetWidth}x${c.offsetHeight}`, seen: `${Math.round(q.width)}x${Math.round(q.height)}`, x: Math.round(q.left) }; });
        const imgs = Array.from(sec.querySelectorAll('img')).map((im) => { const q = im.getBoundingClientRect(); return `${im.currentSrc.split('/').pop()} ${im.naturalWidth} ${Math.round(q.width)}x${Math.round(q.height)}`; });
        return { label: sec.getAttribute('aria-label'), roomTop: Math.round(a - top), roomBottom: Math.round(bot - b), left: Math.round(l), right: Math.round(innerWidth - r), scrolls: sec.dataset.deckScrollable ?? '', cards, imgs };
      }, Number(idx));
      say(`@@note@@${which} ${path} ${w}x${h} ${i} ${JSON.stringify(m)}`);
      const want = path === 'resources' ? m.cards.length > 0 : /touch|talking/.test(m.label ?? '');
      if (want && SHOTS.has(String(w)) && !(w === 375 && h === 812)) out(`${which}-${path}-${w}x${h}-${i}.jpg`, await page.screenshot({ type: 'jpeg', quality: 82 }));
    }
    await ctx.close();
  });
}

import { test, type Page } from '@playwright/test';
import sharp from 'sharp';

/* TEMPORARY: before and after pictures and font measurements, printed to the log. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => {
  const s = b.toString('base64');
  for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`);
};
const DECKS = ['/', '/resources/', '/contact/'];
const PAGES = ['/blog/', '/blog/how-the-iso-9001-audit-fee-is-set/', '/services/', '/services/business-plan/', '/services/risk-scan/', '/services/systems-builder/', '/services/certified-care/', '/services/export-ready/', '/services/qhse-control/', '/guides/', '/guides/iso-9001-cost-guyana/', '/guides/guyana-development-bank-loan/', '/business-growth-assessment/', '/preqal-not-prequel/', '/ace/', '/privacy-policy/', '/terms-of-service/', '/no-such-page/'];
/* What a Mac, iPhone or most cloud machines showed: Inter stands in for the
   visitor's own interface font. Only this one variable differs. */
const OLD = "@import url('https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400..900;1,400..900&display=swap'); :root{--font-sans:'Inter',sans-serif !important}";

async function ready(page: Page, path: string, old: boolean) {
  await page.goto(B + path, { waitUntil: 'networkidle' });
  if (old) await page.addStyleTag({ content: OLD });
  await page.getByRole('button', { name: /Decline/i }).click({ timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(old ? 900 : 400);
}
const measure = (page: Page) =>
  page.evaluate(() => {
    const seen: Record<string, number> = {}; const lines: string[] = []; const clip: string[] = [];
    const W = document.documentElement.clientWidth;
    document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
      if (!own) return;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('.sr-only')) return;
      const key = `${cs.fontFamily.split(',')[0].replace(/["']/g, '')} ${cs.fontWeight}${cs.fontStyle === 'italic' ? 'i' : ''}`;
      seen[key] = (seen[key] ?? 0) + 1;
      const hid = el.closest('[aria-hidden="true"]');
      const t = (el.textContent ?? '').trim().slice(0, 34);
      if (/^H[123]$/.test(el.tagName)) { const g = document.createRange(); g.selectNodeContents(el); const ys = new Set(Array.from(g.getClientRects()).map((q) => Math.round(q.bottom / 6))); lines.push(`${t}=${ys.size}`); }
      if (!hid && (r.right > W + 1 || r.left < -1) && !el.closest('.overflow-x-auto,.snap-x')) clip.push(`edge:${t}`);
      if (cs.overflow !== 'visible' && el.scrollWidth > el.clientWidth + 1) clip.push(`cut:${t}`);
      if (/^(A|BUTTON)$/.test(el.tagName) && r.height > 62 && !hid) clip.push(`tallbtn:${t}:${Math.round(r.height)}`);
    });
    return { seen, lines, clip, side: document.documentElement.scrollWidth - W };
  });

for (const [n, w, h] of [['computer', 1440, 813], ['phone', 390, 844]] as const) {
  for (const old of [true, false]) {
    const tag = `${n}-${old ? 'before' : 'after'}`;
    test.only(`decks ${tag}`, async ({ page }) => {
      test.setTimeout(170_000);
      await page.setViewportSize({ width: w, height: h });
      for (const path of DECKS) {
        await ready(page, path, old);
        const count = await page.locator('main section.deck-slide').count();
        for (let i = 0; i < count; i++) {
          if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1900); }
          out(`${n}-d${path.replace(/\//g, '') || 'home'}-${i + 1}-${old ? 'a' : 'b'}.jpg`, await sharp(await page.screenshot()).resize({ width: n === 'phone' ? 390 : 960 }).jpeg({ quality: 70 }).toBuffer());
        }
      }
    });
    test.only(`pages ${tag}`, async ({ page }) => {
      test.setTimeout(280_000);
      await page.setViewportSize({ width: w, height: h });
      for (const path of PAGES) {
        await ready(page, path, old);
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
        await page.waitForTimeout(800);
        out(`${n}-p${path.replace(/\//g, '_')}-${old ? 'a' : 'b'}.jpg`, await sharp(await page.screenshot({ fullPage: true })).resize({ width: n === 'phone' ? 300 : 620 }).jpeg({ quality: 60 }).toBuffer());
      }
    });
  }
}
for (const w of [320, 360, 375, 390, 412, 768, 1024, 1280, 1440]) {
  test.only(`measure ${w}`, async ({ page }) => {
    test.setTimeout(280_000);
    await page.setViewportSize({ width: w, height: w < 700 ? (w < 370 ? 640 : 780) : 800 });
    for (const path of [...DECKS, ...PAGES]) {
      await ready(page, path, false);
      const b = await measure(page);
      await page.addStyleTag({ content: OLD }); await page.waitForTimeout(700);
      const a = await measure(page);
      const moved = b.lines.filter((l, i) => l !== a.lines[i]).map((l) => `${l} (was ${a.lines[b.lines.indexOf(l)]?.split('=').pop()})`);
      const isNew = (c: string) => !a.clip.includes(c);
      say(`@@m@@${w} ${path} side=${b.side}/${a.side} fonts=${JSON.stringify(b.seen)} NEWCLIP=${JSON.stringify(b.clip.filter(isNew))} oldclip=${b.clip.length - b.clip.filter(isNew).length} LINES=${JSON.stringify(moved)}`);
    }
    if (w === 390) say(`@@loaded@@${JSON.stringify(await page.evaluate(() => Array.from(document.fonts).filter((f) => f.family.includes('Rubik') && f.status === 'loaded').map((f) => `${f.weight}${f.style}`)))}`);
  });
}

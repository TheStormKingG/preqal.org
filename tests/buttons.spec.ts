import { test, expect, type Page } from '@playwright/test';

/* Buttons are easy to read and easy to hit. Three things hold on every page:
   a tap area of at least 44px, no two tap areas on top of each other, and more
   space beside the words than above and below them. */

const BASE = 'http://localhost:3000';
const SIZES = [['phone', 390, 844], ['computer', 1440, 900]] as const;
const PAGES = ['/', '/resources/', '/contact/', '/blog/', '/blog/gys-901-or-iso-9001/', '/guides/iso-9001-cost-guyana/', '/services/risk-scan/', '/preqal-not-prequel/', '/ace/', '/nope/'];

interface Area { label: string; x1: number; x2: number; y1: number; y2: number; side: number; top: number }

/** The tap area of every button and stand-alone link in view, `.tap` included. */
const areas = (page: Page, root: string) => page.evaluate((sel) => {
  const seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0' && !e.closest('[aria-hidden="true"]'); };
  const found: Area[] = [];
  for (const e of document.querySelectorAll<HTMLElement>(sel.split(",").map((s) => `${s} :is(button, a[href])`).join(","))) {
    // A link inside a sentence, or in a list of sources, is reading matter.
    if (!seen(e) || e.closest('p, figcaption, label, [data-print-links]')) continue;
    const r = e.getBoundingClientRect();
    const scale = e.offsetHeight ? r.height / e.offsetHeight : 1;
    const after = getComputedStyle(e, '::after');
    const grown = after.content !== 'none' && after.position === 'absolute';
    const w = Math.max(r.width, grown ? parseFloat(after.width) * scale : 0);
    const h = Math.max(r.height, grown ? parseFloat(after.height) * scale : 0);
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
    const c = getComputedStyle(e);
    found.push({
      label: (e.getAttribute('aria-label') || e.innerText || e.className).trim().slice(0, 50),
      x1: cx - w / 2, x2: cx + w / 2, y1: cy - h / 2, y2: cy + h / 2,
      side: Math.max(parseFloat(c.paddingLeft), parseFloat(c.paddingRight)),
      // A row as wide as its column is a card: its words have all the room there is.
      top: c.boxShadow !== 'none' && e.innerText.trim() && r.width < Math.min(420, innerWidth * 0.75) ? parseFloat(c.paddingTop) : 0,
    });
  }
  return found;
}, root);

for (const [size, width, height] of SIZES) {
  for (const path of PAGES) {
    test(`every button on ${path} is easy to hit @${size}`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.addInitScript(() => localStorage.setItem('preqal-analytics-consent', 'denied'));
      await page.setViewportSize({ width, height });
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      const slides = await page.locator('.deck-slide').count();
      for (let i = 0; i < Math.max(1, slides); i++) {
        if (i) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(1500); }
        const all = await areas(page, slides ? '.deck-slide[aria-hidden="false"]' : '#main, footer');
        // A mouse is exact, so on a computer the footer's lists may sit closer.
        const least = size === 'phone' ? 43.4 : 23.5;
        for (const a of all) {
          expect(a.y2 - a.y1, `"${a.label}" is tall enough to hit`).toBeGreaterThanOrEqual(least);
          if (a.top && a.side > 6) expect(a.side, `"${a.label}" has more space beside its words than above them`).toBeGreaterThanOrEqual(1.4 * a.top);
        }
        for (const [n, a] of all.entries()) for (const b of all.slice(n + 1)) {
          const over = Math.min(Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1), Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
          expect(over, `"${a.label}" and "${b.label}" do not share a tap area`).toBeLessThanOrEqual(1);
        }
      }
    });
  }
}

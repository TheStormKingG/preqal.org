import { test, expect, type Page } from '@playwright/test';

/* Every slide has to own exactly one screen at every size the deck runs at,
   with nothing clipped at either edge. Measured against the local dev server. */

const SIZES = [
  { name: 'phone 375x667', w: 375, h: 667 },
  { name: 'phone 390x844', w: 390, h: 844 },
  { name: 'phone 375x812', w: 375, h: 812 },
  /* The short bands the scale ladder steps down for — untested, they drifted. */
  { name: 'short phone 390x760', w: 390, h: 760 },
  { name: 'small phone 375x620', w: 375, h: 620 },
  { name: 'tablet 768x1024', w: 768, h: 1024 },
  { name: 'laptop 1280x800', w: 1280, h: 800 },
  { name: 'desktop 1440x900', w: 1440, h: 900 },
];

interface Row { label: string; over: number }

const overflows = (page: Page) =>
  page.evaluate(() => {
    const wrap = document.querySelector('main .relative.w-full.overflow-hidden');
    if (!wrap?.firstElementChild) return null;
    const rows: { label: string; over: number }[] = [];
    wrap.firstElementChild.querySelectorAll(':scope > section').forEach((sec) => {
      const sr = sec.getBoundingClientRect();
      /* Measured against the slide's content box, not its border box: the
         gutter above and below is reserved space, and content reaching into
         it is exactly the "jammed against the bars" look we are ruling out. */
      const pad = getComputedStyle(sec);
      const top = sr.top + (parseFloat(pad.paddingTop) || 0);
      const room = sr.height - (parseFloat(pad.paddingTop) || 0) - (parseFloat(pad.paddingBottom) || 0);
      let min = Infinity;
      let max = -Infinity;
      sec.querySelectorAll('*').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (b.height === 0 && b.width === 0) return;
        /* Decorative washes (radial glows, texture overlays) are pointer-events-none
           and clipped by their section's overflow-hidden, so running past the slide
           edge is by design — only content the reader must see counts here. */
        if (getComputedStyle(el).pointerEvents === 'none') return;
        min = Math.min(min, b.top - top);
        max = Math.max(max, b.bottom - top);
      });
      rows.push({
        label: sec.getAttribute('aria-label') ?? '',
        over: Math.round(Math.max(0, max - room) + Math.max(0, -min)),
      });
    });
    return rows;
  });

for (const s of SIZES) {
  test(`every slide fits one screen — ${s.name}`, async ({ browser }) => {
    /* Measured with reduced motion. This test is about where things finally
       sit, and the deck's entrance moves are transforms that settle when a
       slide is first seen: Phase 01's photo column starts 26px low and rises
       as the slide arrives. Measured on load, before the IntersectionObserver
       had decided whether that off-screen slide was "in view", it read as a
       27px overflow on some runs and not others. Reduced motion starts every
       piece in its resting place, so only real layout is measured. The other
       half of that flake was the font: see below. */
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.setViewportSize({ width: s.w, height: s.h });
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    /* Rubik is self-hosted (@fontsource), but on a slow CI runner its files
       could still be missing when the slides were measured, and the wider
       fallback font pushes Phase 01 about 25px past its slide (CI screenshots,
       9 Dec 2026). document.fonts.check() cannot catch that: it says yes even
       for a font that failed or does not exist. So wait until the weights the
       slides use are actually loaded, reload once if they are not, and fail
       plainly if Rubik never arrives rather than as a false overflow. */
    const rubikLoaded = () =>
      page.evaluate(async () => {
        const want = ['400', '500', '700', '800'];
        await Promise.all(want.map((w) => document.fonts.load(`${w} 16px Rubik`).catch(() => [])));
        await document.fonts.ready;
        const faces = Array.from(document.fonts).filter((f) => f.family.replace(/["']/g, '') === 'Rubik');
        return want.every((w) => faces.some((f) => f.weight === w && f.status === 'loaded'));
      });
    let fontsOk = false;
    for (let attempt = 0; attempt < 2 && !fontsOk; attempt++) {
      if (attempt) await page.reload({ waitUntil: 'networkidle' });
      fontsOk = await rubikLoaded();
      if (!fontsOk) await page.waitForTimeout(15000).then(async () => (fontsOk = await rubikLoaded()));
    }
    expect(fontsOk, 'Rubik did not load, so the fit cannot be judged').toBe(true);
    await page.waitForTimeout(1500);

    const rows = (await overflows(page)) as Row[] | null;
    expect(rows, 'the deck should render at every width').not.toBeNull();
    expect(rows!.length).toBe(8);
    /* If something overflows, say what and why: the element that sticks out
       furthest, its font and transform, and the state of every Rubik face. */
    const diag = async (label: string) =>
      page.evaluate((label) => {
        const sec = Array.from(document.querySelectorAll('main section[aria-label]')).find((x) => x.getAttribute('aria-label') === label);
        if (!sec) return '';
        const sr = sec.getBoundingClientRect();
        let worst: Element | null = null;
        let max = -Infinity;
        sec.querySelectorAll('*').forEach((el) => {
          const b = el.getBoundingClientRect();
          if ((!b.width && !b.height) || getComputedStyle(el).pointerEvents === 'none') return;
          if (b.bottom > max) { max = b.bottom; worst = el; }
        });
        const w = worst as Element | null;
        const cs = w ? getComputedStyle(w) : null;
        const faces = Array.from(document.fonts).filter((f) => /Rubik/.test(f.family)).map((f) => `${f.weight}:${f.status}`);
        return JSON.stringify({
          worst: w ? `${w.tagName}.${String((w as HTMLElement).className).slice(0, 60)} "${(w.textContent || '').trim().slice(0, 40)}"` : null,
          bottomPastSlide: Math.round(max - sr.bottom),
          font: cs?.fontFamily,
          transform: cs?.transform,
          h2Height: Math.round(sec.querySelector('h2')?.getBoundingClientRect().height ?? 0),
          rubik: [...new Set(faces)],
        });
      }, label);
    for (const row of rows!) {
      if (row.over > 1) console.warn(`deck-fit ${s.name} ${row.label}:`, await diag(row.label));
      expect(row.over, `${row.label} overflows its slide by ${row.over}px`).toBeLessThanOrEqual(1);
    }

    // the deck replaces page scrolling everywhere, phones included
    const scrolls = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1);
    expect(scrolls, 'the page itself must not scroll').toBe(false);
    await ctx.close();
  });
}

test('phones keep the wick on the left edge, desktop runs it down the gutter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(2200);

  const mobile = await page.evaluate(() => {
    const active = document.querySelector('main section[aria-hidden="false"]');
    const paths = Array.from(active?.querySelectorAll('.lg\\:hidden path[data-wick]') ?? []);
    const boxes = paths.map((p) => p.getBoundingClientRect());
    return {
      d: paths.map((p) => p.getAttribute('d') ?? ''),
      top: Math.min(...boxes.map((b) => b.top)),
      bottom: Math.max(...boxes.map((b) => b.bottom)),
      left: Math.min(...boxes.map((b) => b.left)),
    };
  });
  // a road hugging the left edge, top of the slide to the bottom, in two stretches
  expect(mobile.d).toHaveLength(2);
  expect(mobile.d[0]).toMatch(/^M 10\.0 0 /);
  expect(mobile.d[1]).toMatch(/ 10\.0 \d+\.\d$/);
  expect(mobile.left).toBeLessThan(14);
  expect(mobile.bottom - mobile.top).toBeGreaterThan(400);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(1200);
  const desktopCurved = await page.evaluate(() => {
    const p = document.querySelector('main .hidden.lg\\:block path[stroke^="url(#wick"]');
    return (p?.getAttribute('d') ?? '').includes('Q'); // the rounded turn off the gutter into the badge
  });
  expect(desktopCurved).toBe(true);
});

/* The fit checks above measure against each slide's content box, so a slide
   scaled too large fails by reaching into the gutter rather than by visibly
   spilling. This is the gutter itself: without it those checks would pass on
   a layout jammed against the bars top and bottom. */
test('every slide reserves a gutter above and below its content', async ({ page }) => {
  for (const [w, h] of [[390, 844], [375, 667]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('http://localhost:3000/contact', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);

    const rows = await page.evaluate(() => {
      const wrap = document.querySelector('main .relative.w-full.overflow-hidden');
      const out: { label: string; pad: number; slack: number; scrollable: boolean }[] = [];
      wrap?.firstElementChild?.querySelectorAll(':scope > section').forEach((sec) => {
        const cs = getComputedStyle(sec);
        const fit = sec.querySelector('.deck-fit') as HTMLElement | null;
        out.push({
          label: sec.getAttribute('aria-label') ?? '',
          pad: parseFloat(cs.paddingTop) || 0,
          slack: fit ? Math.round(sec.getBoundingClientRect().height - fit.getBoundingClientRect().height) : -1,
          scrollable: sec.getAttribute('data-deck-scrollable') === 'true',
        });
      });
      return out;
    });

    for (const row of rows) {
      if (row.scrollable) {
        // It sizes its own halves from the full height, so a gutter would
        // break the arithmetic that makes them exact.
        expect(row.pad, `${row.label} opts out of the gutter`).toBe(0);
        continue;
      }
      expect(row.pad, `${row.label} reserves a gutter`).toBeGreaterThan(8);
      if (row.slack >= 0) {
        expect(row.slack, `${row.label} is not jammed against the bars`).toBeGreaterThanOrEqual(2 * row.pad);
      }
    }
  }
});

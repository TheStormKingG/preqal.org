import { test, expect, type Page } from '@playwright/test';

/* The phase wick is one unbroken line. On each slide the flame comes in along
   one stretch, lights the badge, then leaves along the other, in the direction
   the reader is travelling. These run against the local dev server. */

const LOCAL = 'http://localhost:3000/';

interface Stretch {
  draw: string;
  offset: number;
  /** First and last points of the path, in slide pixels. */
  start: [number, number];
  end: [number, number];
}
interface PhaseWick {
  above: Stretch | null;
  below: Stretch | null;
  badge: string;
  lit: string;
  w: number;
  h: number;
}
interface Snap {
  active: string;
  phases: PhaseWick[];
}

const readWicks = (page: Page): Promise<Snap> =>
  page.evaluate(() => {
    const slides = Array.from(document.querySelectorAll('main .relative.h-full')).filter((s) =>
      s.querySelector('[data-phase-badge]'),
    );
    const secs = Array.from(document.querySelectorAll('main section[aria-label]'));
    const activeSec = secs.find((s) => s.getAttribute('aria-hidden') === 'false');
    const stretch = (svg: Element | null, name: string) => {
      const p = svg?.querySelector(`path[data-wick="${name}"]`) as SVGPathElement | null;
      if (!p) return null;
      const nums = (p.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
      return {
        draw: p.getAttribute('data-wick-draw') ?? '',
        offset: parseFloat(getComputedStyle(p).strokeDashoffset),
        start: [nums[0], nums[1]] as [number, number],
        end: [nums[nums.length - 2], nums[nums.length - 1]] as [number, number],
      };
    };
    return {
      active: activeSec?.getAttribute('aria-label') ?? '',
      phases: slides.map((s) => {
        // The desktop svg is the first of the two; the phone's is display:none here.
        const svg = s.querySelector('svg');
        const badge = s.querySelector('[data-phase-badge] > div') as HTMLElement | null;
        const r = s.getBoundingClientRect();
        return {
          above: stretch(svg, 'above'),
          below: stretch(svg, 'below'),
          badge: badge?.style.transform ?? '',
          lit: s.querySelector('.phase-head')?.getAttribute('data-lit') ?? '',
          w: r.width,
          h: r.height,
        };
      }),
    };
  });

const SETTLE = 2600; // a full run: in, the beat at the badge, and out

test.describe('phase wick', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(LOCAL, { waitUntil: 'networkidle' });
    await page.waitForSelector('main .relative.h-full', { timeout: 10_000 });
  });

  test('travelling down, the flame comes in from above and carries on out below', async ({ page }) => {
    await page.keyboard.press('ArrowDown'); // Phase 01
    await page.keyboard.press('ArrowDown'); // Phase 02
    await page.waitForTimeout(500);

    const mid = (await readWicks(page)).phases[1];
    expect(mid.above!.draw, 'the stretch above burns first').toBe('burning');
    expect(mid.above!.offset, 'revealed from the top').toBeGreaterThan(0);
    expect(mid.below!.draw, 'the stretch below waits for the badge').toBe('hidden');
    expect(mid.badge, 'the badge has not lit yet').toBe('scale(0.18)');
    expect(mid.lit, 'nor has the headline').toBe('false');

    await page.waitForTimeout(SETTLE);
    const snap = await readWicks(page);
    expect(snap.active).toContain('Phase 02');
    const p2 = snap.phases[1];
    expect(p2.above!.offset).toBe(0);
    expect(p2.below!.offset).toBe(0);
    expect(p2.badge).toBe('scale(1)');
    expect(p2.lit).toBe('true');
  });

  test('travelling back up, the flame comes in from below', async ({ page }) => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); // Phase 03
    await page.waitForTimeout(SETTLE);
    await page.keyboard.press('ArrowUp'); // back to Phase 02
    await page.waitForTimeout(500);

    const mid = (await readWicks(page)).phases[1];
    expect(mid.below!.draw).toBe('burning');
    expect(mid.below!.offset, 'revealed from the bottom').toBeLessThan(0);
    expect(mid.above!.draw).toBe('hidden');

    await page.waitForTimeout(SETTLE);
    const p2 = (await readWicks(page)).phases[1];
    expect(p2.above!.offset).toBe(0);
    expect(p2.below!.offset).toBe(0);
    expect(p2.badge).toBe('scale(1)');
  });

  test('the line is unbroken: each slide ends where the next begins', async ({ page }) => {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(SETTLE);
    const { phases } = await readWicks(page);
    expect(phases).toHaveLength(5);
    for (let i = 0; i < phases.length - 1; i++) {
      const out = phases[i].below!;
      const into = phases[i + 1].above!;
      expect(out.end[1], `phase ${i + 1} runs to its bottom edge`).toBeCloseTo(phases[i].h, 0);
      expect(into.start[1], `phase ${i + 2} starts at its top edge`).toBe(0);
      expect(Math.abs(out.end[0] - into.start[0]), 'at the same point across').toBeLessThan(1);
    }
  });

  test('the road starts at 01 and ends at 05', async ({ page }) => {
    await page.keyboard.press('ArrowDown'); // Phase 01, forward
    await page.waitForTimeout(SETTLE);
    const first = (await readWicks(page)).phases[0];
    expect(first.above, 'nothing runs above the first badge').toBeNull();
    expect(first.below!.offset).toBe(0);
    expect(first.badge).toBe('scale(1)');

    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown'); // Phase 05
    await page.waitForTimeout(SETTLE);
    const last = (await readWicks(page)).phases[4];
    expect(last.below, 'nothing runs below the last badge').toBeNull();
    expect(last.above!.offset).toBe(0);
    expect(last.badge).toBe('scale(1)');
  });

  test('a slide being left stays fully lit while it is still on screen', async ({ page }) => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); // Phase 03
    await page.waitForTimeout(SETTLE);
    await page.keyboard.press('ArrowUp'); // direction change, Phase 03 slides away
    await page.waitForTimeout(400); // mid-flight, still on screen

    const p3 = (await readWicks(page)).phases[2];
    expect(p3.above!.offset).toBe(0);
    expect(p3.below!.offset).toBe(0);
  });

  test('a slide left mid-run finishes its line, so the road never shows a gap', async ({ page }) => {
    await page.keyboard.press('ArrowDown'); // Phase 01
    await page.waitForTimeout(SETTLE);
    await page.keyboard.press('ArrowDown'); // Phase 02
    await page.waitForTimeout(1250); // the deck is free again; the flame has not left 02 yet
    await page.keyboard.press('ArrowDown'); // Phase 03
    await page.waitForTimeout(300);

    const snap = await readWicks(page);
    expect(snap.active).toContain('Phase 03');
    expect(snap.phases[1].below!.offset, 'phase 02 ran its line out to the edge').toBe(0);
  });

  test('repeat visits draw from the same end as the first visit', async ({ page }) => {
    const midFlight = async (key: 'ArrowDown' | 'ArrowUp', phase: number, seg: 'above' | 'below') => {
      await page.keyboard.press(key);
      await page.waitForTimeout(450);
      return (await readWicks(page)).phases[phase][seg]!.offset;
    };

    await page.keyboard.press('ArrowDown'); // Phase 01
    await page.waitForTimeout(SETTLE);

    const downFirst = await midFlight('ArrowDown', 1, 'above'); // -> 02
    await page.waitForTimeout(SETTLE);
    const upFirst = await midFlight('ArrowUp', 0, 'below'); // -> 01
    await page.waitForTimeout(SETTLE);
    const downAgain = await midFlight('ArrowDown', 1, 'above'); // -> 02 again
    await page.waitForTimeout(SETTLE);
    const upAgain = await midFlight('ArrowUp', 0, 'below'); // -> 01 again

    expect(downFirst).toBeGreaterThan(0);
    expect(downAgain).toBeGreaterThan(0);
    expect(upFirst).toBeLessThan(0);
    expect(upAgain).toBeLessThan(0);
  });

  test('with reduced motion the whole line is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(600);
    const p1 = (await readWicks(page)).phases[0];
    expect(p1.below!.offset).toBe(0);
    expect(p1.badge).toBe('scale(1)');
    expect(p1.lit).toBe('true');
  });
});

import { test, expect, type Page } from '@playwright/test';

/* The phase wick is one road. On each slide the flame comes in along one
   stretch, lights the badge and stops there. It only burns on, along the
   other stretch, when the reader moves to the next slide. These run against
   the local dev server. */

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

/* Watch every frame for a while and keep what each phase's wick looked
   like. The run in now takes a fifth of a second (the whole move is 0.9s),
   too short to hit reliably with a fixed wait, so the tests look back over
   what happened instead of sampling one moment. */
type Frame = { t: number; phases: { above: { draw: string; offset: number } | null; below: { draw: string; offset: number } | null; badge: string; lit: string }[] };
const record = async (page: Page, ms: number, act: () => Promise<void>): Promise<Frame[]> => {
  await page.evaluate((ms) => {
    const w = window as unknown as { __frames: unknown[] };
    w.__frames = [];
    const t0 = performance.now();
    const loop = (now: number) => {
      const slides = Array.from(document.querySelectorAll('main .relative.h-full')).filter((s) => s.querySelector('[data-phase-badge]'));
      const seg = (svg: Element | null, name: string) => {
        const p = svg?.querySelector(`path[data-wick="${name}"]`) as SVGPathElement | null;
        return p ? { draw: p.getAttribute('data-wick-draw') ?? '', offset: parseFloat(getComputedStyle(p).strokeDashoffset) } : null;
      };
      w.__frames.push({
        t: now - t0,
        phases: slides.map((s) => {
          const svg = s.querySelector('svg');
          return {
            above: seg(svg, 'above'),
            below: seg(svg, 'below'),
            badge: (s.querySelector('[data-phase-badge] > div') as HTMLElement | null)?.style.transform ?? '',
            lit: s.querySelector('h2.phase-head')?.getAttribute('data-lit') ?? '',
          };
        }),
      });
      if (now - t0 < ms) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, ms);
  await act();
  await page.waitForTimeout(ms + 100);
  return page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);
};
/** The first frame in which a stretch is burning. */
const firstBurning = (frames: Frame[], phase: number, seg: 'above' | 'below') =>
  frames.find((f) => f.phases[phase]?.[seg]?.draw === 'burning')?.phases[phase];

const SETTLE = 2200; // the slide before burns out, this one burns in, the badge lights

test.describe('phase wick', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(LOCAL, { waitUntil: 'networkidle' });
    await page.waitForSelector('main .relative.h-full', { timeout: 10_000 });
  });

  test('travelling down, the flame comes in from above and stops at the number', async ({ page }) => {
    await page.keyboard.press('ArrowDown'); // Phase 01
    await page.waitForTimeout(SETTLE);
    const frames = await record(page, 1000, () => page.keyboard.press('ArrowDown')); // Phase 02
    const mid = firstBurning(frames, 1, 'above');
    expect(mid, 'the stretch above burns in').toBeTruthy();
    expect(mid!.above!.offset, 'revealed from the top').toBeGreaterThan(0);
    expect(mid!.badge, 'the badge has not lit yet').toBe('scale(0.18)');
    expect(mid!.lit, 'nor has the headline').toBe('false');

    await page.waitForTimeout(SETTLE);
    const snap = await readWicks(page);
    expect(snap.active).toContain('Phase 02');
    const p2 = snap.phases[1];
    expect(p2.above!.offset).toBe(0);
    expect(p2.badge).toBe('scale(1)');
    expect(p2.lit).toBe('true');
    expect(p2.below!.draw, 'the flame rests at the number; the road beyond stays unlit').toBe('hidden');

    // Still resting there well after everything has settled.
    await page.waitForTimeout(1500);
    expect((await readWicks(page)).phases[1].below!.draw).toBe('hidden');
  });

  test('the flame only moves on when the reader does', async ({ page }) => {
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown'); // Phase 02
    await page.waitForTimeout(SETTLE + 400);
    const frames = await record(page, 1000, () => page.keyboard.press('ArrowDown')); // leave 02 for 03

    const leaving = firstBurning(frames, 1, 'below');
    expect(leaving, 'phase 02 burns out towards 03').toBeTruthy();
    expect(leaving!.below!.offset, 'from the badge downwards').toBeGreaterThan(0);

    const pickUp = frames.findIndex((f) => f.phases[2]?.above?.draw === 'burning');
    expect(pickUp, 'and phase 03 picks it up').toBeGreaterThan(-1);
    const firstOut = frames.findIndex((f) => f.phases[1]?.below?.draw === 'burning');
    expect(pickUp, 'after 02 has started burning out').toBeGreaterThanOrEqual(firstOut);
    /* It burns all the way out to the join (it is rewound once its slide is
       off-screen, so look for the moment it got there). */
    expect(frames.some((f) => f.phases[1]?.below?.offset === 0), 'out to the join').toBe(true);
  });

  test('travelling back up, the flame comes in from below and stops at the number', async ({ page }) => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); // Phase 03
    await page.waitForTimeout(SETTLE);
    const frames = await record(page, 1000, () => page.keyboard.press('ArrowUp')); // back to Phase 02
    const mid = firstBurning(frames, 1, 'below');
    expect(mid, 'the stretch below burns in').toBeTruthy();
    expect(mid!.below!.offset, 'revealed from the bottom').toBeLessThan(0);
    expect(mid!.above!.draw).toBe('hidden');

    await page.waitForTimeout(SETTLE);
    const p2 = (await readWicks(page)).phases[1];
    expect(p2.below!.offset).toBe(0);
    expect(p2.above!.draw).toBe('hidden');
    expect(p2.badge).toBe('scale(1)');
  });

  test('the road is unbroken: each slide ends where the next begins', async ({ page }) => {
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
    expect(first.badge, 'the first badge lights on its own').toBe('scale(1)');
    expect(first.below!.draw, 'and the flame waits there').toBe('hidden');

    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(1400);
    }
    await page.waitForTimeout(SETTLE);
    const snap = await readWicks(page);
    expect(snap.active).toContain('Phase 05');
    const last = snap.phases[4];
    expect(last.below, 'nothing runs below the last badge').toBeNull();
    expect(last.above!.offset).toBe(0);
    expect(last.badge).toBe('scale(1)');
  });

  test('turning back along the stretch already burnt redraws nothing', async ({ page }) => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); // Phase 03
    await page.waitForTimeout(SETTLE);
    await page.keyboard.press('ArrowUp'); // Phase 03 slides away, back the way the flame came
    await page.waitForTimeout(400); // mid-flight, still on screen

    const p3 = (await readWicks(page)).phases[2];
    expect(p3.above!.offset, 'the stretch it came in on stays lit').toBe(0);
    expect(p3.below!.draw, 'and nothing burns the other way').toBe('hidden');
  });

  test('repeat visits draw from the same end as the first visit', async ({ page }) => {
    const midFlight = async (key: 'ArrowDown' | 'ArrowUp', phase: number, seg: 'above' | 'below') => {
      const frames = await record(page, 900, () => page.keyboard.press(key));
      return firstBurning(frames, phase, seg)?.[seg]?.offset ?? NaN;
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

  test('with reduced motion the badge is lit and the road to it is drawn', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(900);
    const p2 = (await readWicks(page)).phases[1];
    expect(p2.above!.offset).toBe(0);
    expect(p2.badge).toBe('scale(1)');
    expect(p2.lit).toBe('true');
  });
});

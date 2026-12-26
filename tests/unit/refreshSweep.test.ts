import { describe, expect, it } from 'vitest';
import { linePosition, waitFor, wholeDots } from '../../lib/refreshSweep';

describe('the colour line of a pull to refresh', () => {
  it('is part way down a quick refresh, and near the foot of a slow one', () => {
    expect(linePosition(0)).toBe(0);
    expect(linePosition(620)).toBeGreaterThan(0.3);
    expect(linePosition(3000)).toBeGreaterThan(0.75);
  });
  it('never stops and never lands while it waits', () => {
    for (let ms = 0; ms < 20_000; ms += 250) expect(linePosition(ms + 250)).toBeGreaterThan(linePosition(ms) + 0.0003);
    expect(linePosition(60_000)).toBeLessThan(0.97);
  });
  it('carries on from wherever a reload interrupted it', () => {
    for (const at of [0, 0.2, 0.5, 0.85]) expect(linePosition(waitFor(at))).toBeCloseTo(at, 3);
  });
});

describe('wholeDots', () => {
  it('rests on whole screen dots only, one dot at a time, and never goes back', () => {
    for (const perPixel of [1, 2, 2.625, 3]) {
      const path = Array.from({ length: 41 }, (_, i) => ({ offset: i / 40, y: linePosition(i * 500) * 664 }));
      const stops = wholeDots(path, perPixel);
      expect(stops[0].offset).toBe(0);
      expect(stops.at(-1)!.offset).toBe(1);
      stops.forEach((s, i) => {
        const dot = s.y * perPixel;
        expect(Math.abs(dot - Math.round(dot))).toBeLessThan(1e-6);
        if (i + 1 < stops.length) {
          const ahead = Math.round(stops[i + 1].y * perPixel) - Math.round(dot);
          expect(ahead).toBeGreaterThanOrEqual(0);
          expect(s.easing).toBe(`steps(${Math.max(1, ahead)})`);
        }
      });
    }
  });
});

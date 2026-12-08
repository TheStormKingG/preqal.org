import { describe, expect, it } from 'vitest';
import { cubicBezier, parseCubicBezier } from '../../lib/cubicBezier';

describe('cubicBezier', () => {
  it('starts at 0 and ends at 1', () => {
    const f = cubicBezier(0.45, 0, 0.8, 0.6);
    expect(f(0)).toBe(0);
    expect(f(1)).toBe(1);
  });

  it('is the straight line for linear control points', () => {
    const f = cubicBezier(0, 0, 1, 1);
    for (const x of [0.1, 0.33, 0.5, 0.9]) expect(f(x)).toBeCloseTo(x, 4);
  });

  it('matches the known midpoint of CSS ease', () => {
    // cubic-bezier(0.25, 0.1, 0.25, 1) at x = 0.5 is about 0.8024.
    expect(cubicBezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 3);
  });

  it('never goes backwards on the wick curves', () => {
    const curves: [number, number, number, number][] = [[0.45, 0, 0.8, 0.6], [0.4, 0, 0.9, 0.7]];
    for (const c of curves) {
      const f = cubicBezier(...c);
      let last = 0;
      for (let i = 1; i <= 100; i++) {
        const v = f(i / 100);
        expect(v).toBeGreaterThanOrEqual(last - 1e-9);
        last = v;
      }
    }
  });

  it('reads the numbers out of a CSS string', () => {
    expect(parseCubicBezier('cubic-bezier(0.45, 0, 0.8, 0.6)')).toEqual([0.45, 0, 0.8, 0.6]);
    expect(parseCubicBezier('ease')).toEqual([0.25, 0.1, 0.25, 1]);
  });
});

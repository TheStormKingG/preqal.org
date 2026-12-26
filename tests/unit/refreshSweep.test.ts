import { describe, expect, it } from 'vitest';
import { linePosition, waitFor } from '../../lib/refreshSweep';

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

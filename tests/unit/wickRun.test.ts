import { describe, it, expect } from 'vitest';
import { wickEntry, wickExit, wickDraw } from '../../lib/wickRun';

describe('wickEntry() and wickExit()', () => {
  it('a middle phase going down: in from above, out below', () => {
    expect(wickEntry(2, 5, true)).toBe('above');
    expect(wickExit(2, 5, true)).toBe('below');
  });

  it('a middle phase going up: in from below, out above', () => {
    expect(wickEntry(2, 5, false)).toBe('below');
    expect(wickExit(2, 5, false)).toBe('above');
  });

  it('the road starts at the first badge', () => {
    expect(wickEntry(0, 5, true)).toBeNull();
    expect(wickExit(0, 5, true)).toBe('below');
    expect(wickExit(0, 5, false)).toBeNull();
  });

  it('the road ends at the last badge', () => {
    expect(wickExit(4, 5, true)).toBeNull();
    expect(wickEntry(4, 5, false)).toBeNull();
    expect(wickExit(4, 5, false)).toBe('above');
  });
});

describe('wickDraw()', () => {
  it('the arriving stretch burns in, then stays burnt', () => {
    expect(wickDraw('above', 'above', null, 'idle')).toBe('hidden');
    expect(wickDraw('above', 'above', null, 'in')).toBe('burning');
    expect(wickDraw('above', 'above', null, 'lit')).toBe('burnt');
  });

  it('the flame rests at the badge: the far stretch stays unlit until the slide is left', () => {
    expect(wickDraw('below', 'above', null, 'in')).toBe('hidden');
    expect(wickDraw('below', 'above', null, 'lit')).toBe('hidden');
    expect(wickDraw('below', 'above', 'below', 'out')).toBe('burning');
  });

  it('turning back along the stretch already burnt redraws nothing', () => {
    expect(wickDraw('above', 'above', 'above', 'out')).toBe('burnt');
    expect(wickDraw('below', 'above', 'above', 'out')).toBe('hidden');
  });
});

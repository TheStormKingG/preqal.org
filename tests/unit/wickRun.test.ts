import { describe, it, expect } from 'vitest';
import { wickPlan, wickDraw } from '../../lib/wickRun';

describe('wickPlan()', () => {
  it('a middle phase going down: in from above, out below', () => {
    expect(wickPlan(2, 5, true)).toEqual({ first: 'above', second: 'below', hiddenOffset: 1 });
  });

  it('a middle phase going up: in from below, out above', () => {
    expect(wickPlan(2, 5, false)).toEqual({ first: 'below', second: 'above', hiddenOffset: -1 });
  });

  it('the first phase going down lights its badge first, then runs out below', () => {
    expect(wickPlan(0, 5, true)).toEqual({ first: null, second: 'below', hiddenOffset: 1 });
  });

  it('the first phase going up is the end of the road', () => {
    expect(wickPlan(0, 5, false)).toEqual({ first: 'below', second: null, hiddenOffset: -1 });
  });

  it('the last phase going down is the end of the road', () => {
    expect(wickPlan(4, 5, true)).toEqual({ first: 'above', second: null, hiddenOffset: 1 });
  });

  it('the last phase going up lights its badge first, then runs out above', () => {
    expect(wickPlan(4, 5, false)).toEqual({ first: null, second: 'above', hiddenOffset: -1 });
  });
});

describe('wickDraw()', () => {
  const plan = wickPlan(2, 5, true);

  it('the arriving stretch burns during "in" and stays burnt', () => {
    expect(wickDraw('above', plan, 'idle')).toBe('hidden');
    expect(wickDraw('above', plan, 'in')).toBe('burning');
    expect(wickDraw('above', plan, 'lit')).toBe('burnt');
    expect(wickDraw('above', plan, 'done')).toBe('burnt');
  });

  it('the leaving stretch waits for the badge, then burns during "out"', () => {
    expect(wickDraw('below', plan, 'in')).toBe('hidden');
    expect(wickDraw('below', plan, 'lit')).toBe('hidden');
    expect(wickDraw('below', plan, 'out')).toBe('burning');
    expect(wickDraw('below', plan, 'done')).toBe('burnt');
  });

  it('a stretch the slide does not have is never drawn', () => {
    expect(wickDraw('above', wickPlan(0, 5, true), 'done')).toBeNull();
    expect(wickDraw('below', wickPlan(4, 5, false), 'done')).toBeNull();
  });
});

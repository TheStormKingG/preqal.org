/* How the phase wick burns across one slide.
 *
 * The wick is one unbroken line through all five phases. On each slide it has
 * two stretches: `above` (the top edge down to the numbered badge) and `below`
 * (the badge down to the bottom edge). The bottom of one slide and the top of
 * the next meet at the same point, so the line reads as one road.
 *
 * The reader drives the direction. Moving down the deck the flame comes in
 * from above, lights the badge, then carries on out of the bottom. Moving back
 * up it does the same in reverse. The road starts at the first badge and ends
 * at the last, so those two have no stretch beyond them: where there is no
 * stretch to arrive along, the badge lights first and the flame runs out of it. */

export type WickSegment = 'above' | 'below';

export interface WickPlan {
  /** The stretch the flame arrives along, or null when the badge lights first. */
  first: WickSegment | null;
  /** The stretch the flame leaves along after the badge lights, or null at the end of the road. */
  second: WickSegment | null;
  /** stroke-dashoffset while hidden: 1 draws a path from its start, -1 from its far end. */
  hiddenOffset: 1 | -1;
}

export const wickPlan = (index: number, count: number, goingDown: boolean): WickPlan => {
  const hasAbove = index > 0;
  const hasBelow = index < count - 1;
  return goingDown
    ? { first: hasAbove ? 'above' : null, second: hasBelow ? 'below' : null, hiddenOffset: 1 }
    : { first: hasBelow ? 'below' : null, second: hasAbove ? 'above' : null, hiddenOffset: -1 };
};

export type WickStage = 'idle' | 'in' | 'lit' | 'out' | 'done';
export type WickDraw = 'hidden' | 'burning' | 'burnt';

/** What one stretch looks like at a given stage of the run. */
export const wickDraw = (segment: WickSegment, plan: WickPlan, stage: WickStage): WickDraw | null => {
  if (segment === plan.first) return stage === 'idle' ? 'hidden' : stage === 'in' ? 'burning' : 'burnt';
  if (segment === plan.second) return stage === 'done' ? 'burnt' : stage === 'out' ? 'burning' : 'hidden';
  return null; // this stretch does not exist on this slide
};

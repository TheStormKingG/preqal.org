/* How the phase wick burns across one slide.
 *
 * The wick is one road through all five phases. On each slide it has two
 * stretches: `above` (the top edge down to the numbered badge) and `below`
 * (the badge down to the bottom edge). The bottom of one slide and the top of
 * the next meet at the same point.
 *
 * The flame stops at the number. Arriving on a slide it burns in along one
 * stretch and rests at the badge. It only moves on when the reader does: as
 * the slide is left, the flame burns out along the stretch that leads to the
 * next slide, and picks up from there.
 *
 * The road starts at the first badge and ends at the last, so those two have
 * no stretch beyond them. */

export type WickSegment = 'above' | 'below';
export type WickStage = 'idle' | 'in' | 'lit' | 'out';
export type WickDraw = 'hidden' | 'burning' | 'burnt';

/** The stretch the flame arrives along, or null when the road starts at this badge. */
export const wickEntry = (index: number, count: number, goingDown: boolean): WickSegment | null =>
  goingDown ? (index > 0 ? 'above' : null) : index < count - 1 ? 'below' : null;

/** The stretch the flame leaves along, or null when the road ends at this badge. */
export const wickExit = (index: number, count: number, goingDown: boolean): WickSegment | null =>
  goingDown ? (index < count - 1 ? 'below' : null) : index > 0 ? 'above' : null;

/** What one stretch looks like at a given stage of the run. */
export const wickDraw = (
  segment: WickSegment,
  entry: WickSegment | null,
  exit: WickSegment | null,
  stage: WickStage,
): WickDraw => {
  if (stage === 'idle') return 'hidden';
  // The stretch the flame came in on stays burnt, even if the reader turns back along it.
  if (segment === entry) return stage === 'in' ? 'burning' : 'burnt';
  if (segment === exit && stage === 'out') return 'burning';
  return 'hidden';
};

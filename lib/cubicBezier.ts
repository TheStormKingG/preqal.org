/* The same timing curve as CSS `cubic-bezier(x1, y1, x2, y2)`, as a function
 * from elapsed share (0 to 1) to progress (0 to 1).
 *
 * The wick's line is drawn by a CSS transition, and the dot that rides its
 * front is moved by script. Both have to use one curve, or the dot would run
 * ahead of the line or lag behind it. */
export const cubicBezier = (x1: number, y1: number, x2: number, y2: number) => {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  /* Find the curve parameter whose x is the elapsed share: Newton first, and
     bisection if Newton stalls on a flat stretch. */
  const solve = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-6) return t;
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };

  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return sy(solve(x));
  };
};

/** Reads the four numbers out of a CSS `cubic-bezier(...)` string. */
export const parseCubicBezier = (css: string): [number, number, number, number] => {
  const m = css.match(/cubic-bezier\(([^)]+)\)/);
  const n = m ? m[1].split(',').map((v) => parseFloat(v)) : [];
  return n.length === 4 && n.every(Number.isFinite) ? [n[0], n[1], n[2], n[3]] : [0.25, 0.1, 0.25, 1];
};

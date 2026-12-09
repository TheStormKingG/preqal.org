import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/* ─── Recolour ───
   Moving to a phase slide turns the whole screen grey. When the journey dot
   melts into the numbered box and the box pops, the colour comes back,
   spreading out from the box to every corner.

   One layer does it: a see-through panel fixed over the whole screen that
   greys whatever is behind it (backdrop-filter). A round hole in it, centred
   on the box, grows from nothing to the farthest corner, so colour shows
   inside the hole and grey outside, with a soft edge between them. It never
   catches taps.

   (9 Dec 2026: an earlier version also drew water rings and bent the slide
   under them. Stefan asked for the recolour alone.)

   Reduced motion: none of this; the page stays in colour. ───────────────── */

const SPREAD_MS = 440;         // box to the farthest corner (0.9s in all, with the dot's run)
const GREY_FADE_MS = 120;      // colour draining as a move starts
const EDGE = 70;               // px, soft edge between colour and grey

type Point = { x: number; y: number };

let grey: HTMLDivElement | null = null;
let raf = 0;
let greyAmount = 0;            // 0 colour … 1 grey, the panel's current strength

export const recolourSupported = () =>
  typeof CSS !== 'undefined' &&
  (CSS.supports('backdrop-filter', 'grayscale(1)') || CSS.supports('-webkit-backdrop-filter', 'grayscale(1)'));

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function setGrey(amount: number) {
  greyAmount = amount;
  if (!grey) return;
  const f = amount > 0.001 ? `grayscale(${amount.toFixed(3)})` : 'none';
  grey.style.backdropFilter = f;
  (grey.style as unknown as Record<string, string>).webkitBackdropFilter = f;
  grey.style.display = amount > 0.001 ? 'block' : 'none';
}

function setHole(at: Point | null, r: number) {
  if (!grey) return;
  const m = at
    ? `radial-gradient(circle at ${at.x.toFixed(1)}px ${at.y.toFixed(1)}px, transparent ${Math.max(0, r - EDGE).toFixed(1)}px, #000 ${r.toFixed(1)}px)`
    : 'none';
  grey.style.maskImage = m;
  (grey.style as unknown as Record<string, string>).webkitMaskImage = m;
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}

function fadeTo(target: number, then?: () => void) {
  stop();
  const from = greyAmount;
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / GREY_FADE_MS);
    setGrey(from + (target - from) * p);
    if (p < 1) raf = requestAnimationFrame(tick);
    else then?.();
  };
  raf = requestAnimationFrame(tick);
}

/** Drain the colour from the whole screen, quickly. */
export function greyPage() {
  if (!grey || !recolourSupported() || reduced()) return;
  setHole(null, 0);
  fadeTo(1);
}

/** Bring the colour back everywhere at once, from no point in particular. */
export function colourPage() {
  if (!grey) return;
  if (greyAmount <= 0.001) {
    stop();
    return setGrey(0);
  }
  fadeTo(0, () => setHole(null, 0));
}

/**
 * Bring the colour back, spreading out from a point. `origin` is asked again
 * every frame, so the colour keeps spreading from the box even while its
 * slide is still gliding into place.
 */
export function recolourFrom(origin: () => Point | null) {
  if (!grey || !recolourSupported() || reduced()) return colourPage();
  stop();
  setGrey(1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const start = origin() ?? { x: W / 2, y: H / 2 };
  const reach =
    Math.max(
      Math.hypot(start.x, start.y),
      Math.hypot(W - start.x, start.y),
      Math.hypot(start.x, H - start.y),
      Math.hypot(W - start.x, H - start.y),
    ) + EDGE + 40;
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / SPREAD_MS);
    const e = 1 - Math.pow(1 - p, 2.2); // quick off the box, easing as it spreads
    setHole(origin() ?? start, e * reach);
    if (p < 1) {
      raf = requestAnimationFrame(tick);
    } else {
      setGrey(0);
      setHole(null, 0);
      raf = 0;
    }
  };
  raf = requestAnimationFrame(tick);
}

/** The grey layer. Mount once on the page that uses it. */
const ColourRipple: React.FC = () => {
  const greyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!greyRef.current) return;
    /* The page is pre-built for search engines, and that copy of the HTML
       carries lifeless layers from this component (older versions had three).
       The browser keeps them beside ours, so they are removed. */
    document.querySelectorAll('[data-colour-ripple]').forEach((el) => {
      if (el !== greyRef.current) el.remove();
    });
    grey = greyRef.current;
    setGrey(0);
    return () => {
      stop();
      grey = null;
      greyAmount = 0;
    };
  }, []);

  if (typeof document === 'undefined') return null;
  /* Above everything, the nav and the cookie bar included: the whole screen
     goes grey. pointer-events: none, so taps go straight through. */
  return createPortal(
    <div
      ref={greyRef}
      aria-hidden="true"
      data-colour-ripple="grey"
      className="pointer-events-none fixed inset-0 z-[200]"
      style={{ display: 'none' }}
    />,
    document.body,
  );
};

export default ColourRipple;

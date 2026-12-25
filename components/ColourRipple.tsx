import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/* ─── Recolour ───
   Every move on the site turns the whole screen grey and then brings the
   colour back, spreading out from a point to every corner:

   - A slide with a numbered box (the five journey phases) spreads it from
     that box, the moment the journey dot melts in and the box pops.
   - Every other slide, on every deck, spreads it from the middle of the
     screen, on the same clock.
   - A move from one page to another greys the swipe out and in, and spreads
     the colour from the middle as the new page lands.

   Mounted once, in App, so it outlives the page being left.
   (25 Dec 2026: until then only the five phases had it, and only Home
   mounted it. Stefan asked for it on every slide and page change.)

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
/* A slide with no box waits as long as a phase's dot takes to run in and melt
   (LEAVE + BURN_IN + MERGE in Home), so every slide keeps the same 0.9s. */
const SLIDE_WAIT_MS = 420;
const SLIDE_WAIT_PHONE_MS = 360;
const PAGE_WAIT_MS = 160;      // new page in view before its colour spreads
/* Nothing may leave the site grey. If whoever should bring the colour back
   has not (a page file still downloading, say), it comes back on its own. */
const FAILSAFE_MS = 1600;

type Point = { x: number; y: number };

let grey: HTMLDivElement | null = null;
let raf = 0;
let greyAmount = 0;            // 0 colour … 1 grey, the panel's current strength
let hole: { at: Point; r: number } | null = null; // the open hole, if any
let timer = 0;                 // the recolour waiting to happen
let boxWaiting = false;        // grey, until the arriving slide's box pops
let pageMoving = false;        // a page swipe is under way; the slides under it stay out of it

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

/* `fill` is how grey the inside of the hole is: 0 while colour spreads, and
   rising to 1 when a new move closes a hole that was still opening. */
function setHole(at: Point | null, r: number, fill = 0) {
  hole = at ? { at, r } : null;
  if (!grey) return;
  const m = at
    ? `radial-gradient(circle at ${at.x.toFixed(1)}px ${at.y.toFixed(1)}px, ${fill > 0 ? `rgba(0,0,0,${fill.toFixed(3)})` : 'transparent'} ${Math.max(0, r - EDGE).toFixed(1)}px, #000 ${r.toFixed(1)}px)`
    : 'none';
  grey.style.maskImage = m;
  (grey.style as unknown as Record<string, string>).webkitMaskImage = m;
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}

function wait(ms: number, then: () => void) {
  window.clearTimeout(timer);
  timer = window.setTimeout(then, ms);
}

/* Drain the colour from the whole screen, quickly. A move made while the last
   one's colour is still spreading fades that patch back to grey rather than
   snapping it. */
function drain() {
  stop();
  const from = greyAmount;
  const open = hole;
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, Math.max(0, (now - t0) / GREY_FADE_MS));
    setGrey(from + (1 - from) * p);
    if (open && p < 1) setHole(open.at, open.r, p);
    else setHole(null, 0);
    raf = p < 1 ? requestAnimationFrame(tick) : 0;
  };
  raf = requestAnimationFrame(tick);
}

const off = () => !grey || !recolourSupported() || reduced();
const middle = (): Point => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

/**
 * A deck moved to another slide. `ownPoint` is for a slide that brings the
 * colour back itself, from its numbered box, with recolourFrom().
 */
export function recolourSlide(ownPoint = false) {
  if (off() || pageMoving) return;
  drain();
  boxWaiting = ownPoint;
  const phone = window.matchMedia('(max-width: 1023px)').matches;
  wait(ownPoint ? FAILSAFE_MS : phone ? SLIDE_WAIT_PHONE_MS : SLIDE_WAIT_MS, () => spread(middle));
}

/** Another page was chosen and this one is about to swipe away. */
export function greyForPageMove() {
  if (off()) return;
  pageMoving = true;
  boxWaiting = false;
  drain();
  wait(FAILSAFE_MS, colourForPageMove);
}

function colourForPageMove() {
  pageMoving = false;
  spread(middle);
}

/** The new page is on the screen, swiping in. */
export function pageArrived() {
  if (!pageMoving) return;
  wait(PAGE_WAIT_MS, colourForPageMove);
}

/** Colour from a point on the slide that is arriving (a phase's numbered box).
    Ignored if the screen is not waiting for one: a page swipe took over. */
export function recolourFrom(origin: () => Point | null) {
  if (off() || !boxWaiting) return;
  spread(origin);
}

/**
 * Bring the colour back, spreading out from a point. `origin` is asked again
 * every frame, so the colour keeps spreading from the box even while its
 * slide is still gliding into place.
 */
function spread(origin: () => Point | null) {
  window.clearTimeout(timer);
  boxWaiting = false;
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

/** The grey layer. Mounted once, in App. */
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
      window.clearTimeout(timer);
      grey = null;
      greyAmount = 0;
      hole = null;
      boxWaiting = false;
      pageMoving = false;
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

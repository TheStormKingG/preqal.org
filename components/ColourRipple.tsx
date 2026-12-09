import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/* ─── Colour ripple ───
   Moving to a phase slide turns the whole screen grey. When the journey dot
   melts into the numbered box and the box pops, a ripple leaves the box like
   a stone dropped in water and runs out to every corner, and the colour
   comes back where the wave has passed.

   Three layers, all fixed over the whole screen, none of them catching taps:
   1. Grey. A see-through panel that greys whatever is behind it
      (backdrop-filter). A round hole in it, centred on the box, grows with
      the wave, so colour shows inside the hole and grey outside.
   2. Light on the water. A canvas that draws the wave crests: a bright edge
      on the side facing the light and a shadow on the far side, with a few
      smaller rings trailing behind the first, the way water rings follow
      one another. This is what makes it read as 3D rather than as a line.
   3. Bend. While the wave runs, the slide itself is pushed and pulled under
      the crests by an SVG displacement filter, so the page under the wave
      bends like things seen through moving water. If the device cannot keep
      up, this layer switches itself off for the rest of the visit and the
      other two carry on.

   Reduced motion: none of this; the page stays in colour. ───────────────── */

const WAVE_MS = 440;           // box to the farthest corner (0.9s in all, with the dot's run)
const GREY_FADE_MS = 120;      // colour draining as a move starts
const EDGE = 70;               // px, soft edge between colour and grey
const BEND_DESKTOP = 12;       // px, strongest push of the bend at the start
const BEND_PHONE = 7;
const FILTER_ID = 'preqal-water';

type Point = { x: number; y: number };
type Layers = {
  grey: HTMLDivElement;
  canvas: HTMLCanvasElement;
  wave: SVGFEImageElement;
  bend: SVGFEDisplacementMapElement;
};

let layers: Layers | null = null;
let raf = 0;
let greyAmount = 0;            // 0 colour … 1 grey, the panel's current strength
let bendTarget: HTMLElement | null = null;
/* Safari's engine (every browser on an iPhone or iPad, and Safari on a Mac)
   draws nothing at all for an HTML element under an SVG water filter like
   this one, so the slide would vanish. There the bend is left out and the
   grey, the colour wave and the light on the crests carry the effect. */
const webkitOnly = () =>
  typeof navigator !== 'undefined' &&
  /AppleWebKit/.test(navigator.userAgent) &&
  !/(Chrome|Chromium|Edg)\//.test(navigator.userAgent);
let bendOK = true;             // switched off for the visit if frames run slow

export const rippleSupported = () =>
  typeof CSS !== 'undefined' &&
  (CSS.supports('backdrop-filter', 'grayscale(1)') || CSS.supports('-webkit-backdrop-filter', 'grayscale(1)'));

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ─── The water's shape, drawn once ───
   A picture of one ring of waves, seen from above, with the wave front on the
   rim. Each pixel says which way and how far to push the page at that spot:
   red for left–right, green for up–down, mid-grey for "don't move". The
   picture is stretched to the wave's size every frame, so the rings widen as
   they travel, as real ones do. */
let waveMap: string | null = null;
function makeWaveMap(): string {
  if (waveMap) return waveMap;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  // Height of the water at distance s from the centre (s = 1 is the front).
  const height = (s: number) => {
    if (s >= 1 || s <= 0) return 0;
    const behind = 1 - s; // 0 at the front, growing towards the centre
    const lead = Math.min(1, behind / 0.04); // the front rises out of flat water
    return lead * Math.sin((behind / 0.16) * Math.PI * 2) * Math.exp(-behind * 5.5);
  };
  const slope = (s: number) => (height(s + 0.004) - height(s - 0.004)) / 0.008;
  let peak = 0;
  for (let i = 0; i < 400; i++) peak = Math.max(peak, Math.abs(slope(i / 400)));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x + 0.5) / (N / 2) - 1;
      const dy = (y + 0.5) / (N / 2) - 1;
      const s = Math.hypot(dx, dy);
      const k = (y * N + x) * 4;
      if (s >= 1 || s === 0) {
        img.data[k] = 128;
        img.data[k + 1] = 128;
        img.data[k + 2] = 128;
        img.data[k + 3] = s >= 1 ? 0 : 255;
        continue;
      }
      const m = slope(s) / peak; // -1 … 1, along the radius
      img.data[k] = Math.round(128 + 127 * m * (dx / s));
      img.data[k + 1] = Math.round(128 + 127 * m * (dy / s));
      img.data[k + 2] = 128;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  waveMap = c.toDataURL('image/png');
  return waveMap;
}

function setGrey(amount: number) {
  greyAmount = amount;
  if (!layers) return;
  const g = layers.grey;
  const f = amount > 0.001 ? `grayscale(${amount.toFixed(3)})` : 'none';
  g.style.backdropFilter = f;
  (g.style as unknown as Record<string, string>).webkitBackdropFilter = f;
  g.style.display = amount > 0.001 ? 'block' : 'none';
}

function setHole(at: Point | null, r: number) {
  if (!layers) return;
  const g = layers.grey;
  const m = at
    ? `radial-gradient(circle at ${at.x.toFixed(1)}px ${at.y.toFixed(1)}px, transparent ${Math.max(0, r - EDGE).toFixed(1)}px, #000 ${r.toFixed(1)}px)`
    : 'none';
  g.style.maskImage = m;
  (g.style as unknown as Record<string, string>).webkitMaskImage = m;
}

function clearCanvas() {
  if (!layers) return;
  const c = layers.canvas;
  c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  c.style.display = 'none';
}

function endBend() {
  if (bendTarget) {
    bendTarget.style.filter = '';
    bendTarget = null;
  }
  layers?.bend.setAttribute('scale', '0');
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  endBend();
  clearCanvas();
}

/** Drain the colour from the whole screen, quickly. */
export function greyPage() {
  if (!layers || !rippleSupported() || reduced()) return;
  stop();
  setHole(null, 0);
  const from = greyAmount;
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / GREY_FADE_MS);
    setGrey(from + (1 - from) * p);
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

/** Bring the colour back everywhere at once, without a ripple. */
export function colourPage() {
  if (!layers) return;
  stop();
  if (greyAmount <= 0.001) return setGrey(0);
  const from = greyAmount;
  const t0 = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / GREY_FADE_MS);
    setGrey(from * (1 - p));
    if (p < 1) raf = requestAnimationFrame(tick);
    else setHole(null, 0);
  };
  raf = requestAnimationFrame(tick);
}

/**
 * Send a ripple out from a point, bringing the colour back as it goes.
 * `origin` is asked again every frame, so the ripple stays on the box even
 * while its slide is still gliding into place. `target` is the slide that
 * bends under the wave.
 */
export function rippleColour(origin: () => Point | null, target: HTMLElement | null) {
  if (!layers || !rippleSupported() || reduced()) return colourPage();
  stop();
  setGrey(1);
  const L = layers;
  const phone = window.matchMedia('(hover: none)').matches;
  const bendMax = phone ? BEND_PHONE : BEND_DESKTOP;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const c = L.canvas;
  c.width = Math.round(W * dpr);
  c.height = Math.round(H * dpr);
  c.style.display = 'block';
  const ctx = c.getContext('2d')!;

  if (bendOK && target && !webkitOnly()) {
    L.wave.setAttribute('href', makeWaveMap());
    bendTarget = target;
    target.style.filter = `url(#${FILTER_ID})`;
  }

  const t0 = performance.now();
  let last = t0;
  let slow = 0;
  let frames = 0;
  const start = origin() ?? { x: W / 2, y: H / 2 };
  const reach =
    Math.max(
      Math.hypot(start.x, start.y),
      Math.hypot(W - start.x, start.y),
      Math.hypot(start.x, H - start.y),
      Math.hypot(W - start.x, H - start.y),
    ) + EDGE + 40;

  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / WAVE_MS);
    // Fast off the box, easing as it spreads, like a real ring losing energy.
    const e = 1 - Math.pow(1 - p, 2.2);
    const R = e * reach;
    const at = origin() ?? start;
    setHole(at, R);

    /* Light on the water: each crest is a thin bright band on the side facing
       the light (up and to the left) and a shadow band on the far side. */
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const fade = 1 - Math.pow(p, 1.4);
    const w = 7 + R * 0.018; // crest half-width; grows as the ring spreads
    for (let i = 0; i < 4; i++) {
      const r = R - i * w * 3.2;
      if (r <= w) break;
      const a = fade * Math.pow(0.6, i);
      /* One crest: a band of colour across [r - w, r + w], strongest at
         `peak` (0 inner edge … 1 outer edge), drawn around a centre nudged
         by (dx, dy) so the light sits on one side of the ring. */
      const band = (dx: number, dy: number, rgb: string, alpha: number, peak: number) => {
        const inner = Math.max(0, r - w);
        const g = ctx.createRadialGradient(at.x + dx, at.y + dy, inner, at.x + dx, at.y + dy, r + w);
        g.addColorStop(0, `rgba(${rgb},0)`);
        g.addColorStop(peak, `rgba(${rgb},${alpha.toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(at.x + dx, at.y + dy, r + w, 0, Math.PI * 2);
        ctx.arc(at.x + dx, at.y + dy, inner, 0, Math.PI * 2, true);
        ctx.fill();
      };
      band(2, 3, '15,23,42', 0.22 * a, 0.72);       // shade on the back of the crest
      band(-1.5, -2, '255,255,255', 0.8 * a, 0.38); // light catching its face
      band(0, 0, '245,158,11', 0.1 * a, 0.5);       // a little amber from the box
    }

    /* Bend: the wave map is stretched over the ring and the slide is pushed
       by it, hardest at the start and calming as the ring spreads. */
    if (bendTarget) {
      const box = bendTarget.getBoundingClientRect();
      const lx = at.x - box.left;
      const ly = at.y - box.top;
      L.wave.setAttribute('x', (lx - R).toFixed(1));
      L.wave.setAttribute('y', (ly - R).toFixed(1));
      L.wave.setAttribute('width', Math.max(1, 2 * R).toFixed(1));
      L.wave.setAttribute('height', Math.max(1, 2 * R).toFixed(1));
      L.bend.setAttribute('scale', (bendMax * Math.pow(1 - p, 1.8)).toFixed(2));

      /* If frames come slower than ~25 a second, this device cannot afford
         the bend: drop it now and for the rest of the visit. */
      frames++;
      if (frames > 3 && now - last > 40) slow++;
      if (slow >= 4) {
        bendOK = false;
        endBend();
      }
    }
    last = now;

    if (p < 1) {
      raf = requestAnimationFrame(tick);
    } else {
      endBend();
      clearCanvas();
      setGrey(0);
      setHole(null, 0);
      raf = 0;
    }
  };
  raf = requestAnimationFrame(tick);
}

/** The three layers. Mount once on the page that uses the ripple. */
const ColourRipple: React.FC = () => {
  const greyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waveRef = useRef<SVGFEImageElement>(null);
  const bendRef = useRef<SVGFEDisplacementMapElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!greyRef.current || !canvasRef.current || !waveRef.current || !bendRef.current) return;
    /* The page is pre-built for search engines, and that copy of the HTML
       carries a lifeless set of these layers. The browser keeps it and adds
       ours beside it. Its filter would win the shared id (the first one in
       the page is the one used) and the bend would do nothing, so the
       leftovers are removed. */
    const own = [greyRef.current, canvasRef.current, svgRef.current];
    document.querySelectorAll('[data-colour-ripple]').forEach((el) => {
      if (!own.includes(el as never)) el.remove();
    });
    layers = { grey: greyRef.current, canvas: canvasRef.current, wave: waveRef.current, bend: bendRef.current };
    setGrey(0);
    return () => {
      stop();
      layers = null;
      greyAmount = 0;
    };
  }, []);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <>
      {/* Above everything, the nav and the cookie bar included: the whole
          screen goes grey. pointer-events: none, so taps go straight through. */}
      <div
        ref={greyRef}
        aria-hidden="true"
        data-colour-ripple="grey"
        className="pointer-events-none fixed inset-0 z-[200]"
        style={{ display: 'none' }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-colour-ripple="light"
        className="pointer-events-none fixed inset-0 z-[201] h-full w-full"
        style={{ display: 'none' }}
      />
      <svg
        ref={svgRef}
        aria-hidden="true"
        data-colour-ripple="filter"
        width="0"
        height="0"
        style={{ position: 'absolute', width: 0, height: 0 }}
      >
        <filter
          id={FILTER_ID}
          x="0"
          y="0"
          width="100%"
          height="100%"
          primitiveUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodColor="rgb(128,128,128)" result="flat" />
          <feImage ref={waveRef} preserveAspectRatio="none" x="0" y="0" width="1" height="1" result="wave" />
          <feComposite in="wave" in2="flat" operator="over" result="map" />
          <feDisplacementMap ref={bendRef} in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </>,
    document.body,
  );
};

export default ColourRipple;

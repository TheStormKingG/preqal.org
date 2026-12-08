import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from 'framer-motion';
import { href } from '../lib/paths';

/* ─── The liquid nav ───
   Both bars, the top one from md up and the phone's bottom one, mark the page
   you are on with the same blob of amber-tinted liquid glass, and draw a wavy
   line under a label as the mouse rests on it.

   The blob is a rounded rectangle of glass, only lightly tinted (19% amber,
   so 81% of what is behind it shows through). It warms the frosted bar
   behind it, has a bright rim along its top edge, a soft amber shade along
   its bottom, and a streak of light across its upper half, so it reads as a
   raised, rounded piece of glass rather than a flat highlight.

   When another page is chosen, it melts and flows across. Its two ends move
   on separate springs: the end facing the new page leaps ahead, the far end
   is heavier and follows late. While it is stretched out it flattens and its
   corners melt fully round, like a run of liquid. As the tail catches up it
   gathers back into a crisp rounded rectangle and settles with a small wobble.

   The wavy line is a short sine wave that flows sideways under the label. It
   draws in from the left when the mouse arrives and retracts when it leaves.
   It shows on mouse hover and keyboard focus, not on touch, where a tap
   would only flash it. */

interface NavItem {
  name: string;
  path: string;
}

interface Slot {
  left: number;
  right: number;
  top: number;
  height: number;
}

type Variant = 'top' | 'bottom';

const PAD = { top: 16, bottom: 14 } as const; // px of blob either side of the label
const BLOB_H = { top: 38, bottom: 34 } as const; // px tall
const CORNER = 13; // px corner radius at rest
const LEAD = { type: 'spring', stiffness: 430, damping: 34, mass: 0.9 } as const;
const TRAIL = { type: 'spring', stiffness: 150, damping: 17, mass: 1.1 } as const;

/* ─── Wavy hover line ─── */
/* Gentle on purpose: half the waves, half the height, half the speed and a
   third thinner than the first version, which read as busy. */
const WAVE_LEN = 24; // px from crest to crest
const WAVE_AMP = 1.1; // px above and below the middle
const WAVE_SPEED = 8.6; // px per second the wave drifts sideways
const WAVE_STROKE = 1.2; // px
const wavePath = (() => {
  // Long enough to cover the widest label plus one wavelength to scroll into.
  let d = `M 0 3 q ${WAVE_LEN / 4} ${-WAVE_AMP * 2} ${WAVE_LEN / 2} 0`;
  for (let x = WAVE_LEN / 2; x < 260; x += WAVE_LEN / 2) d += ` t ${WAVE_LEN / 2} 0`;
  return d;
})();

const WaveLine: React.FC<{ show: boolean; reduced: boolean }> = ({ show, reduced }) => (
  <motion.span
    aria-hidden="true"
    data-nav-wave
    className="pointer-events-none absolute left-0 right-0 -bottom-[7px] h-[6px] block"
    initial={false}
    animate={{ clipPath: show ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)', opacity: show ? 1 : 0 }}
    transition={reduced ? { duration: 0 } : { duration: show ? 0.32 : 0.2, ease: [0.22, 1, 0.36, 1] }}
  >
    <svg width="100%" height="6" className="block overflow-hidden" focusable="false">
      <motion.path
        d={wavePath}
        fill="none"
        stroke="#f59e0b"
        strokeWidth={WAVE_STROKE}
        strokeLinecap="round"
        animate={reduced || !show ? { x: 0 } : { x: [0, -WAVE_LEN] }}
        transition={reduced || !show ? { duration: 0 } : { duration: WAVE_LEN / WAVE_SPEED, ease: 'linear', repeat: Infinity }}
      />
    </svg>
  </motion.span>
);

/* ─── The blob ─── */
const Blob: React.FC<{
  left: MotionValue<number>;
  right: MotionValue<number>;
  rest: React.MutableRefObject<number>;
  top: number;
  height: number;
  shown: boolean;
  reduced: boolean;
}> = ({ left, right, rest, top, height, shown, reduced }) => {
  const width = useTransform(() => Math.max(0, right.get() - left.get()));
  /* How far it is stretched past its resting width, 0 at rest and 1 at
     about double. Negative while the tail overshoots and it bunches up. */
  const stretch = useTransform(() => (right.get() - left.get() - rest.current) / (rest.current + 1));
  // Flatter while stretched, so it seems to keep its volume.
  const scaleY = useTransform(() => {
    const k = stretch.get();
    return k > 0 ? Math.max(0.7, 1 - k * 0.38) : Math.min(1.08, 1 - k * 0.5);
  });
  // The corners melt round as it runs, and firm up again as it gathers.
  const radius = useTransform(() => {
    const k = Math.min(1, Math.max(0, stretch.get() * 2.2));
    return CORNER + (height / 2 - CORNER) * k;
  });
  return (
    <motion.div
      aria-hidden="true"
      data-nav-blob
      className="pointer-events-none absolute left-0 z-0 overflow-hidden"
      style={{
        x: left,
        width,
        top,
        height,
        scaleY,
        borderRadius: radius,
        /* The glass: 19% amber. It needs no blur of its own: the header and
           the tab bar are already frosted, and the particle field animating
           behind them would make a second blur redraw on every frame. */
        backgroundColor: 'rgba(245, 158, 11, 0.19)',
        backgroundImage:
          'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 45%, rgba(217,119,6,0.12) 100%)',
        border: '1px solid rgba(255,255,255,0.6)',
        boxShadow:
          // inside: a bright rim on top, an amber shade along the bottom
          'inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -3px 6px rgba(217,119,6,0.28), ' +
          'inset 0 0 0 1px rgba(245,158,11,0.22), ' +
          // outside: lifted off the bar, the site's soft neumorphic pair
          '0 5px 14px rgba(217,119,6,0.16), 4px 4px 10px rgba(163,177,198,0.55), -3px -3px 8px rgba(255,255,255,0.8)',
        contain: 'layout paint',
        willChange: 'transform, width',
      }}
      initial={false}
      animate={{ opacity: shown ? 1 : 0, scale: shown ? 1 : 0.6 }}
      transition={reduced ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* The streak of light across the top of the glass. */}
      <span
        className="absolute rounded-full"
        style={{
          left: '12%',
          right: '12%',
          top: 2,
          height: '38%',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0))',
        }}
      />
    </motion.div>
  );
};

/* ─── The bar ─── */
const LiquidNav: React.FC<{
  items: NavItem[];
  current: string;
  variant: Variant;
  /** Extra classes for the list itself. */
  className?: string;
}> = ({ items, current, variant, className = '' }) => {
  const reduced = !!useReducedMotion();
  const wrapRef = useRef<HTMLUListElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const slots = useRef<Slot[]>([]);
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  const [hovered, setHovered] = useState(-1);
  const active = items.findIndex((i) => i.path === current);
  /* The page opens after a short transition. The blob should not wait for
     it: it starts pouring on the click. A pick only counts while the route is
     still the one it was made from, so it clears itself once the page lands. */
  const [picked, setPicked] = useState<{ i: number; from: string } | null>(null);
  const target = picked && picked.from === current ? picked.i : active;
  /* The resize observer is set up once, so it reads the target from here.
     A copy captured at set-up would snap the blob back to the first page
     whenever a label changed width, as it does when it turns bold. */
  const targetRef = useRef(target);
  useLayoutEffect(() => {
    targetRef.current = target;
  });

  const left = useMotionValue(0);
  const right = useMotionValue(0);
  const rest = useRef(1); // the blob's width at rest on its current page
  const placed = useRef(false); // has the blob been put anywhere yet
  const runs = useRef<AnimationPlaybackControls[]>([]);
  const pouring = useRef(false);

  /* Pour the blob to slot `i`. `jump` places it with no motion. */
  const pour = useCallback(
    (i: number, jump: boolean) => {
      const s = slots.current[i];
      if (!s) return;
      rest.current = s.right - s.left;
      runs.current.forEach((r) => r.stop());
      runs.current = [];
      if (jump || reduced || !placed.current) {
        left.jump(s.left);
        right.jump(s.right);
        placed.current = true;
        return;
      }
      const goingRight = (s.left + s.right) / 2 > (left.get() + right.get()) / 2;
      const these = [
        animate(left, s.left, goingRight ? TRAIL : LEAD),
        animate(right, s.right, goingRight ? LEAD : TRAIL),
      ];
      runs.current = these;
      pouring.current = true;
      Promise.all(these).then(() => {
        if (runs.current === these) pouring.current = false;
      });
    },
    [left, right, reduced],
  );

  /* Where each label sits, and so where the blob goes for each page. */
  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const w = wrap.getBoundingClientRect();
    const h = BLOB_H[variant];
    slots.current = labelRefs.current.map((el) => {
      if (!el) return { left: 0, right: 0, top: 0, height: h };
      const r = el.getBoundingClientRect();
      const mid = r.top + r.height / 2 - w.top;
      return { left: r.left - w.left - PAD[variant], right: r.right - w.left + PAD[variant], top: mid - h / 2, height: h };
    });
    const s = slots.current[0];
    if (s) setBox((b) => (b && b.top === s.top && b.height === s.height ? b : { top: s.top, height: s.height }));
    /* A resize or a late font moves the labels. At rest the blob snaps to its
       new place; mid-pour it keeps flowing, towards the corrected spot. */
    const t = targetRef.current;
    if (t >= 0) pour(t, !pouring.current);
  }, [pour, variant]);

  useLayoutEffect(() => {
    measure();
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    labelRefs.current.forEach((el) => el && ro.observe(el));
    document.fonts?.ready.then(measure).catch(() => {});
    return () => ro.disconnect();
  }, [measure]);

  /* A new page: pour the blob across to it. */
  useEffect(() => {
    if (target >= 0) pour(target, false);
  }, [target, pour]);

  useEffect(() => () => runs.current.forEach((r) => r.stop()), []);

  const isTop = variant === 'top';
  return (
    <ul ref={wrapRef} className={`relative ${className}`}>
      {box && (
        <Blob
          left={left}
          right={right}
          rest={rest}
          top={box.top}
          height={box.height}
          shown={target >= 0}
          reduced={reduced}
        />
      )}
      {items.map(({ name, path }, i) => {
        const on = i === target;
        return (
          <li key={path} className={isTop ? 'relative z-10' : 'relative z-10 flex-1'}>
            <Link
              to={href(path)}
              aria-current={i === active ? 'page' : undefined}
              onClick={() => setPicked({ i, from: current })}
              className={
                isTop
                  ? 'flex h-11 items-center justify-center px-4 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60'
                  : 'flex h-12 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 rounded-full'
              }
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(i)}
              onPointerLeave={() => setHovered(-1)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHovered(i)}
              onBlur={() => setHovered(-1)}
            >
              <span
                ref={(el) => {
                  labelRefs.current[i] = el;
                }}
                className={navLinkClass(on)}
              >
                {name}
                <WaveLine show={hovered === i && !on} reduced={reduced} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

/** A destination's own styling, shared by both bars. */
export const navLinkClass = (active: boolean) =>
  `relative whitespace-nowrap text-sm transition-colors duration-200 ${
    active ? 'text-slate-900 font-bold' : 'text-slate-500 font-medium hover:text-slate-800'
  }`;

export default LiquidNav;

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, MotionGlobalConfig, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { normalizePath } from '../lib/paths';
import { createSweep, fetchFreshCopy, leavePage, packPage, uncoverPage, type Sweep } from '../lib/refreshSweep';

/* ─── Pull down to refresh ───
   At the very top of a page, pulling down refreshes it. The page follows at
   half the finger's distance, so it feels like rubber. An orange drop swells
   out from under the top bar, stretches on a thinning neck and lets go at the
   exact point where letting go refreshes. Free of the bar it is the Preqal
   mark. On release the page springs up to a short gap, a ring turns round the
   mark while the page loads, and the refreshed page closes the gap: the mark
   slips up under the bar, never cut by the page.
   (26 Dec 2026: Stefan asked for this motion, from a video he sent.)

   The screen turns grey as the finger pulls, all but the drop. On release the
   colour comes back from the top down behind a line that takes as long as the
   refresh does (lib/refreshSweep.ts). (26 Dec 2026: his addition.)

   Mounted once, in App. Pages that scroll are handled here, by touch. A slide
   deck takes every vertical drag for itself, so it works out whether a drag is
   a pull and passes it on through pullTo() and pullEnd().

   Reduced motion: the page stays put and nothing stretches. The mark fades in
   on a white disc and its ring closes as the pull gets far enough. The page
   keeps its colour. ───────────────────────────────────────────────────── */

const PULL_DISTANCE = 160; // px of finger travel that asks for a refresh
const PULL_MIN_MS = 300; // quicker than this is a flick, not a pull
const FOLLOW = 0.5; // the page moves half as far as the finger
const FREE_GAP = PULL_DISTANCE * FOLLOW; // px of gap at which the drop lets go
const EXTRA_GAP = 34; // px the page can still stretch after that
const HOLD_GAP = 66; // px left open while the page loads
const CLAIM = 6; // px of downward travel before a drag on a scrolling page is a pull
const SPIN_MS = 620; // spring and a first turn of the ring, however quick the refresh
const GIVE_UP_MS = 20_000; // a refresh that takes longer than this has failed
const REDRAW_MS = 180; // for a redrawn page to settle before the line runs on
const PAGE_WAIT_MS = 3000; // longest a reloaded page waits for its content
const TOO_LATE_MS = 8000; // .pulled in index.css has closed the page up by itself by now
const GREY_BY = 0.85; // share of the pull by which the screen is fully grey
const SAY_MS = 5000;
const SPRING = [0.34, 1.56, 0.64, 1] as const; // goes a little past, then settles

const R = 17; // the drop
const MARK_R = 16; // the mark, inside its ring
const RING_R = 23;
const UNDER = RING_R + 3; // px above the bar's edge at which all of it is hidden
const W = 120;
const H = 130;
const CX = W / 2;
const RING_LENGTH = 2 * Math.PI * RING_R;
const ORANGE = '#F67702';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const n = (v: number) => v.toFixed(2);

const gapFor = (travel: number) => {
  const free = Math.max(0, travel) * FOLLOW;
  if (free <= FREE_GAP) return free;
  return FREE_GAP + EXTRA_GAP * (1 - Math.exp(-(free - FREE_GAP) / EXTRA_GAP));
};

/** Where the mark sits in its ring: the middle of the gap, until the gap closes.
    Then it goes up under the bar, whole, a little ahead of the page below it. */
const restY = (gap: number) => (gap >= HOLD_GAP ? gap / 2 : mix(-UNDER, HOLD_GAP / 2, gap / HOLD_GAP));

/** A round blob with a point drawn out of it, up (-1) or down (1). */
const blob = (cy: number, r: number, tip: number, side: 1 | -1) => {
  const reach = Math.abs(tip - cy);
  if (reach <= r + 0.5) return `M${n(CX - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
  // The point leaves the circle along its tangent, so there is no corner there.
  const a = Math.min(1.05, 0.55 + (reach - r) / (r * 2.2));
  const x = r * Math.cos(a);
  const y = cy + side * r * Math.sin(a);
  const k = (reach - r * Math.sin(a)) * 0.5;
  const tx = Math.sin(a) * k;
  const ty = side * Math.cos(a) * k;
  const sweep = side < 0 ? 0 : 1;
  return (
    `M${n(CX - x)} ${n(y)}A${n(r)} ${n(r)} 0 1 ${sweep} ${n(CX + x)} ${n(y)}` +
    `C${n(CX + x - tx)} ${n(y + ty)} ${n(CX)} ${n(tip - side * k * 0.7)} ${n(CX)} ${n(tip)}` +
    `C${n(CX)} ${n(tip - side * k * 0.7)} ${n(CX - x + tx)} ${n(y + ty)} ${n(CX - x)} ${n(y)}Z`
  );
};

/** How far up the drop its neck starts, as an angle; `t` is 0 out of the bar, 1 about to part. */
const neckAngle = (t: number) => mix(0.1, 1, t);
const neckY = (y: number, t: number) => (y - R * Math.sin(neckAngle(t))) / 2;

/** The drop still hanging from the bar by its neck. */
const hanging = (y: number, t: number) => {
  const a = neckAngle(t);
  const x = R * Math.cos(a);
  const y2 = y - R * Math.sin(a);
  if (y2 < 1) return blob(y, R, y, 1);
  const top = R * mix(1, 0.86, t);
  const neck = R * (1 - 0.93 * Math.pow(t, 1.8));
  const my = neckY(y, t);
  const k = my * 0.55;
  const s = Math.sin(a) * k;
  const c = Math.cos(a) * k;
  const side = (m: 1 | -1) => ({
    down: `C${n(CX + m * top)} ${n(k * 0.7)} ${n(CX + m * neck)} ${n(my - k)} ${n(CX + m * neck)} ${n(my)}C${n(CX + m * neck)} ${n(my + k)} ${n(CX + m * (x - s))} ${n(y2 - c)} ${n(CX + m * x)} ${n(y2)}`,
    up: `C${n(CX + m * (x - s))} ${n(y2 - c)} ${n(CX + m * neck)} ${n(my + k)} ${n(CX + m * neck)} ${n(my)}C${n(CX + m * neck)} ${n(my - k)} ${n(CX + m * top)} ${n(k * 0.7)} ${n(CX + m * top)} -2`,
  });
  return `M${n(CX - top)} -2${side(-1).down}A${R} ${R} 0 1 0 ${n(CX + x)} ${n(y2)}${side(1).up}Z`;
};

/* The one mounted copy, for the slide deck to talk to. */
let mounted: { to: (travel: number) => void; end: (mayRefresh: boolean) => void } | null = null;
let refreshing = false;
/* This page was opened by a pull, and still has its gap to close. */
let arriving = typeof document !== 'undefined' && document.documentElement.classList.contains('pulled');
if (arriving) MotionGlobalConfig.skipAnimations = true; // it is the same page, so it does not make an entrance

/* App redraws the page being shown, from the start, when this is called. */
let redraw: (() => void) | null = null;
export const onRefresh = (fn: () => void) => {
  redraw = fn;
  return () => { if (redraw === fn) redraw = null; };
};

/** The reader has not gone anywhere, or started typing, while the page was loading. */
const stillAtTop = () =>
  window.scrollY <= 2 &&
  !document.querySelector('[data-deck]:not([data-deck="0"])') &&
  !document.activeElement?.matches('input, textarea, select');
const pause = (ms: number) => new Promise<void>((ok) => { window.setTimeout(ok, ms); });

/** The finger is `travel` px below where the pull started. */
export const pullTo = (travel: number) => mounted?.to(travel);
/** The finger has lifted (true) or the gesture was called off (false). */
export const pullEnd = (lifted: boolean) => mounted?.end(lifted);
/** True from a release that refreshes until the page is back at rest. */
export const isRefreshing = () => refreshing;

/* The hidden tools keep the phone's own pull, and so does the ACE Podcast
   page, which has a look and a mark of its own. */
const OWN_PULL = (pathname: string) => pathname.startsWith('/tools/') || normalizePath(pathname) === '/ace';

const PullToRefresh: React.FC = () => {
  const { pathname } = useLocation();
  const active = !OWN_PULL(pathname);
  const still = !!useReducedMotion();
  const gap = useMotionValue(0); // px the page is held down
  const free = useMotionValue(0); // 0 hanging from the bar, 1 let go of it
  const load = useMotionValue(0); // 0 a drop, 1 the mark in its ring
  const layer = useRef<HTMLDivElement>(null);
  const goo = useRef<SVGPathElement>(null);
  const mark = useRef<SVGGElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sweep = useRef<Sweep | null>(null);
  const callOff = useRef<(() => void) | null>(null); // ends a refresh under way
  const [failed, setFailed] = useState(false);

  /* A refreshed page is the same page, so it does not swipe in from the side
     the way a newly opened one does. */
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('pull-arrived', arriving);
    return () => callOff.current?.(); // another page was opened: nothing left to refresh
  }, [pathname]);

  useEffect(() => {
    if (!failed) return;
    const t = window.setTimeout(() => setFailed(false), SAY_MS);
    return () => window.clearTimeout(t);
  }, [failed]);

  /* Drawing. Every frame is worked out from the three values above, so a pull
     can stop, turn back or be let go of anywhere without a jump. */
  useLayoutEffect(() => {
    const main = document.getElementById('main');
    if (panel.current && !still) sweep.current = createSweep(panel.current);
    const draw = () => {
      const g = gap.get();
      const on = g > 0.2;
      const l = load.get();
      const f = free.get();
      if (layer.current) layer.current.style.visibility = on ? 'visible' : 'hidden';
      if (!goo.current || !mark.current || !ring.current) return;

      if (still) {
        const p = clamp(g / FREE_GAP);
        const y = 34;
        if (layer.current) layer.current.style.opacity = n(clamp(p * 2));
        goo.current.setAttribute('d', blob(y, RING_R + 6, y, 1));
        goo.current.setAttribute('fill', '#ffffff');
        mark.current.setAttribute('transform', `translate(${CX} ${y}) scale(${n(MARK_R / R)})`);
        mark.current.style.opacity = '1';
        ring.current.style.opacity = '1';
        ring.current.setAttribute('stroke-dasharray', `${n(RING_LENGTH * p)} ${n(RING_LENGTH)}`);
        ring.current.parentElement!.setAttribute('transform', `translate(${CX} ${y}) rotate(-90)`);
        return;
      }

      if (main) {
        // `translate`, not `transform`: it moves the page without touching any
        // transform the page sets, and none left behind once it is at rest.
        main.style.translate = on ? `0 ${n(g)}px` : '';
        // The page pushed down must not add a scrollbar at the bottom.
        if (main.parentElement) main.parentElement.style.overflow = on ? 'clip' : '';
      }
      const p = g / FREE_GAP;
      if (!refreshing && !arriving) sweep.current?.tint(clamp(p / GREY_BY));
      const over = Math.max(0, p - 1);
      const hang = R * (-1 + 3.45 * clamp((p - 0.12) / 0.88)) + over * 30;
      const y = mix(hang, restY(g), l);
      const capY = Math.min(0, hang) - 5 * f;
      const capR = R * 0.86 * (1 - 0.35 * f) * (1 - l);
      const r = mix(R, MARK_R, l);
      let d: string;
      if (l > 0.98) d = '';
      else if (f <= 0.01) d = hanging(y, clamp(hang / (R * 2.45)));
      else {
        // The neck has parted: each half draws its point back in.
        const mid = neckY(hang, 1);
        d = blob(y, r, mix(mid, y - r, Math.min(1, f * 1.15)), -1) + (capR > 1 ? blob(capY, capR, mix(mid, capY + capR, Math.min(1, f * 1.15)), 1) : '');
      }
      goo.current.setAttribute('d', d);
      goo.current.setAttribute('fill', ORANGE);
      const shown = Math.max(f, l);
      mark.current.setAttribute('transform', `translate(${CX} ${n(y)}) scale(${n((r / R) * mix(0.55, 1, shown))})`);
      mark.current.style.opacity = n(clamp(shown * 3));
      ring.current.style.opacity = n(clamp(l * 2));
      ring.current.classList.toggle('pull-turning', on && l > 0); // an unseen ring must not keep the phone busy
      ring.current.setAttribute('stroke-dasharray', `${n(RING_LENGTH * 0.72 * clamp(l))} ${n(RING_LENGTH)}`);
      ring.current.parentElement!.setAttribute('transform', `translate(${CX} ${n(y)})`);
    };
    draw();
    const subs = [gap.on('change', draw), free.on('change', draw), load.on('change', draw)];
    return () => {
      subs.forEach((off) => off());
      sweep.current?.stop();
      sweep.current = null;
      if (main) {
        main.style.translate = '';
        if (main.parentElement) main.parentElement.style.overflow = '';
      }
    };
  }, [active, gap, free, load, still]);

  /* What the finger does. */
  useEffect(() => {
    if (!active) return;
    let startedAt = 0;
    let travelled = 0;
    let loose = false; // pulled far enough: the drop is off the bar
    let running: AnimationPlaybackControls[] = [];
    let timer = 0;
    let alive = true;
    const halt = () => { running.forEach((a) => a.stop()); running = []; };

    const to = (travel: number) => {
      if (refreshing) return;
      if (!startedAt) {
        startedAt = performance.now();
        halt();
        load.set(0);
        loose = free.get() > 0.5;
      }
      travelled = travel;
      gap.set(gapFor(travel));
      // A little slack on the way back, or a thumb resting there would flicker.
      const now = loose ? travel > PULL_DISTANCE - 10 : travel >= PULL_DISTANCE;
      if (now === loose) return;
      loose = now;
      if (still) free.set(loose ? 1 : 0);
      else running.push(animate(free, loose ? 1 : 0, { duration: loose ? 0.26 : 0.12, ease: 'easeOut' }));
    };

    /* Everything back at rest. `how` is what becomes of the grey: the line runs
       on to the bottom, or the colour simply returns. */
    const settle = async (how: 'finish' | 'clear') => {
      callOff.current = null;
      halt();
      if (still) gap.set(0);
      else running = [animate(gap, 0, { duration: 0.42, ease: [0.22, 1, 0.36, 1] })];
      // A slow phone can still be closing the gap when the line has landed.
      const closed = still ? undefined : Promise.race([running[0], pause(1500)]);
      await Promise.all([sweep.current?.[how](), closed]);
      if (!alive || callOff.current) return;
      halt();
      gap.set(0); // before `refreshing` ends: from there on the gap makes the grey
      refreshing = false;
      free.set(0);
      load.set(0);
    };

    const refresh = async () => {
      refreshing = true;
      setFailed(false);
      const since = performance.now();
      const ask = new AbortController();
      let off = false;
      callOff.current = () => { off = true; ask.abort(); void settle('clear'); };
      if (!still) {
        free.set(1);
        running = [
          animate(gap, HOLD_GAP, { duration: 0.4, ease: SPRING }),
          animate(load, 1, { duration: 0.24, ease: 'easeOut' }),
        ];
        sweep.current?.start();
      }
      const limit = window.setTimeout(() => ask.abort(), GIVE_UP_MS);
      const copy = await fetchFreshCopy(ask.signal).catch(() => 'failed' as const);
      window.clearTimeout(limit);
      await pause(Math.max(0, (still ? 120 : SPIN_MS) - (performance.now() - since)));
      if (off || !alive) return;

      if (copy === 'failed') {
        setFailed(true);
        void settle('clear');
        return;
      }
      if (copy === 'newer' && stillAtTop()) {
        const packed = await packPage();
        if (off || !alive) return;
        // The line runs on until the very moment this page goes, so its place is noted then.
        const leave = () => leavePage(sweep.current?.at() ?? 0, packed);
        if (!still) window.addEventListener('pagehide', leave);
        window.location.reload();
        // Still here? The reload was stopped, so this page carries on.
        await pause(TOO_LATE_MS);
        window.removeEventListener('pagehide', leave);
        if (off || !alive) return;
        void settle('clear');
        return;
      }
      if (copy === 'same' && stillAtTop()) {
        document.documentElement.classList.add('pull-arrived');
        MotionGlobalConfig.skipAnimations = true;
        redraw?.();
        await pause(REDRAW_MS);
        MotionGlobalConfig.skipAnimations = false;
        if (off || !alive) return;
      }
      void settle('finish');
    };

    const end = (lifted: boolean) => {
      if (!startedAt || refreshing) return;
      const held = performance.now() - startedAt;
      startedAt = 0;
      halt();
      if (lifted && travelled >= PULL_DISTANCE && held >= PULL_MIN_MS) {
        void refresh();
        return;
      }
      running = [
        animate(gap, 0, still ? { duration: 0 } : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }),
        animate(free, 0, { duration: still ? 0 : 0.1 }),
      ];
    };
    mounted = { to, end };

    /* Pages that scroll, and the bars above and below a deck. */
    let from: { x: number; y: number } | null = null;
    let pulling = false;
    const onStart = (e: TouchEvent) => {
      if (pulling) end(false);
      pulling = false;
      from = null;
      if (refreshing || e.touches.length !== 1 || window.scrollY > 0) return;
      if ((window.visualViewport?.scale ?? 1) > 1.01) return; // zoomed in: they are looking around
      const target = e.target as Element | null;
      if (!target || target.closest('[data-deck], input[type="range"], video')) return;
      if (document.querySelector('[data-deck]:not([data-deck="0"])')) return; // past the first slide
      for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
        if (el.scrollTop > 0) return; // something inside the page still has its own way up to go
        if (el.getAttribute('role') === 'dialog') return; // a box open over the page
      }
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onMove = (e: TouchEvent) => {
      if (!from) return;
      const dy = e.touches[0].clientY - from.y;
      const dx = Math.abs(e.touches[0].clientX - from.x);
      if (!pulling) {
        if (e.touches.length > 1 || dy < 0 || dx > Math.max(dy, 3)) { from = null; return; }
        if (e.cancelable) e.preventDefault(); // or the phone starts a pull of its own
        if (dy < CLAIM) return;
        pulling = true;
      }
      if (e.cancelable) e.preventDefault();
      to(dy - CLAIM);
    };
    const onEnd = (e: TouchEvent) => {
      if (pulling) end(e.type === 'touchend');
      pulling = false;
      from = null;
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    /* The phone's own pull to refresh would run on top of this one. */
    const root = document.documentElement;
    root.style.overscrollBehaviorY = 'none';

    /* A page that a pull really reloaded arrives held open, its ring turning
       and its line part way down (index.html and .pulled in index.css). Take
       over from there, and close it up once the page itself is there. */
    if (arriving && performance.now() > TOO_LATE_MS) {
      arriving = false;
      root.classList.remove('pulled');
      document.querySelectorAll('[data-left-page], [data-left-mark]').forEach((el) => el.remove());
      MotionGlobalConfig.skipAnimations = false;
    }
    if (arriving) {
      const line = getComputedStyle(document.body, '::before').transform.match(/matrix\(([^)]+)\)/);
      sweep.current?.start(line ? parseFloat(line[1].split(',')[5]) / window.innerHeight : 0);
      root.classList.remove('pulled');
      gap.set(HOLD_GAP);
      free.set(1);
      load.set(1);
      const since = performance.now();
      const ready = () => {
        if (!document.querySelector('#main .page-transition > :not([data-page-loading])') && performance.now() - since < PAGE_WAIT_MS) {
          timer = window.setTimeout(ready, 60);
          return;
        }
        timer = window.setTimeout(async () => {
          await uncoverPage();
          if (!alive) return;
          MotionGlobalConfig.skipAnimations = false;
          refreshing = true;
          arriving = false;
          void settle('finish');
        }, REDRAW_MS);
      };
      ready();
    }

    return () => {
      alive = false;
      callOff.current = null;
      refreshing = false;
      halt();
      window.clearTimeout(timer);
      sweep.current?.stop();
      gap.set(0);
      free.set(0);
      load.set(0);
      mounted = null;
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
      root.style.overscrollBehaviorY = '';
    };
  }, [active, still, gap, free, load]);

  if (!active) return null;
  return (
    <>
    {/* Grey over the whole screen, the bars included; its top edge is the line. */}
    <div
      ref={panel}
      aria-hidden="true"
      data-pull-grey
      className="pointer-events-none fixed inset-0 z-[200]"
      style={{ display: 'none', willChange: 'transform' }}
    >
      <div className="absolute inset-x-0 bottom-full h-[15px] border-b-[0.78px] border-[#F67702] bg-gradient-to-t from-[#F67702]/25 to-transparent" style={{ opacity: 0 }} />
    </div>
    <p
      role="status"
      className={failed
        ? 'pointer-events-none fixed left-1/2 top-[calc(var(--chrome-top)+12px)] z-[202] w-max max-w-[90vw] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-medium text-white shadow-lg'
        : 'sr-only'}
    >
      {failed ? 'Could not refresh. Check your connection and pull again.' : ''}
    </p>
    {/* Above the grey, so the drop is the one thing that keeps its colour. Its
        top edge is the bar's, and is the only edge that ever cuts the drop. */}
    <div
      ref={layer}
      aria-hidden="true"
      data-pull-drop
      className="pointer-events-none fixed left-1/2 top-[var(--chrome-top)] z-[201] overflow-hidden"
      style={{ width: W, height: H, marginLeft: -W / 2, visibility: 'hidden' }}
    >
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} fill="none">
        <path ref={goo} fill={ORANGE} />
        <g ref={mark} className="pull-mark" transform={`translate(${CX} ${HOLD_GAP / 2}) scale(${MARK_R / R})`}>
          {/* The roundel sits at 254,232 with a radius of 216 in the 512 px
              mark; the clip leaves off the two rules under it. */}
          <clipPath id="pull-mark-clip"><rect x="-20" y="-20" width="40" height="37" /></clipPath>
          <image
            href={`${import.meta.env.BASE_URL}favicon-180.png`}
            x={(-254 * R) / 216}
            y={(-232 * R) / 216}
            width={(512 * R) / 216}
            height={(512 * R) / 216}
            clipPath="url(#pull-mark-clip)"
          />
        </g>
        <g transform={`translate(${CX} ${HOLD_GAP / 2})`}>
          <circle
            ref={ring}
            className="pull-ring"
            r={RING_R}
            stroke={ORANGE}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={`${RING_LENGTH * 0.72} ${RING_LENGTH}`}
          />
        </g>
      </svg>
    </div>
    </>
  );
};

export default PullToRefresh;

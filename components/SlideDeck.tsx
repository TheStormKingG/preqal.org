import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { RotateCw } from 'lucide-react';
import { warp } from './ParticleField';
import { recolourSlide } from './ColourRipple';

/* ─── Full-screen slide deck ───
   Replaces free scrolling with one-gesture-one-slide navigation: wheel,
   trackpad, touch swipe, and keyboard all animate the deck to the next or
   previous full-viewport slide. Each slide owns exactly one viewport — no
   partial sections, no cut-off content. */

export interface DeckSlide {
  label: string;
  node: React.ReactNode;
  /* A slide whose content genuinely cannot fit one screen — a long form, say.
     It scrolls inside itself, and the deck only takes over once that inner
     scroll has run out in the direction of travel. */
  scrollable?: boolean;
  /* Every move greys the screen and brings the colour back (ColourRipple).
     Set this on a slide that brings it back itself, from a point of its own;
     the rest get it from the middle of the screen. */
  ownRecolour?: boolean;
}

interface DeckApi {
  goTo: (i: number) => void;
  index: number;
  count: number;
  /** Direction of the move that brought the deck to `index`: 1 down, -1 up. */
  dir: 1 | -1;
  /** Measured height of one slide, in px — the distance the track travels. */
  slideH: number;
}

/* Which slide a subtree sits in. Parallax needs this: a layer's lag is
   relative to its OWN slide, not to the deck as a whole, or a layer would
   settle permanently offset instead of arriving at its natural position. */
const SlideIndexContext = createContext(0);

const DeckContext = createContext<DeckApi | null>(null);

/** Slide components can call this to jump the deck (null outside a deck). */
export const useDeck = () => useContext(DeckContext);

/** True below `maxWidth` — for pages that only run as a deck on phones. */
export const useBelowWidth = (maxWidth = 1024): boolean => {
  const query = `(max-width: ${maxWidth - 1}px)`;
  const [below, setBelow] = useState<boolean>(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setBelow(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return below;
};

const WHEEL_THRESHOLD = 26; // accumulated deltaY that counts as a gesture
const WHEEL_GESTURE_GAP = 120; // ms between events that still belong to one gesture
const QUIET_GAP = 160; // ms of wheel silence required after a slide change
const SWIPE_THRESHOLD = 34; // px of touch travel that counts as a swipe
/* A flick is short but quick. Distance alone would make the deck feel heavy —
   the reader has already committed by the time a fast thumb has moved 16px. */
const FLICK_DISTANCE = 16; // px
const FLICK_VELOCITY = 0.38; // px per ms
const AXIS_DOMINANCE = 1.2; // vertical travel must beat sideways to move the deck
const LINE_HEIGHT = 16; // px per line, for engines that report wheel deltas in lines
/* Big enough that a coasting trackpad is past it by the time a slide lands,
   small enough that one mouse notch clears it on every engine. */
const PUSH_DELTA = 30;
/* A flick is still ramping up when the slide it asked for starts moving, so
   pushes are only counted once that ramp is over. */
const PUSH_GRACE = 200; // ms into a slide before a further push counts as a new one
const UNLOCK_DELAY = 80; // ms cooldown after the transition settles
const SLIDE_MS = 520; // one slide's travel

/* An inactive slide is inert: out of the tab order and the accessibility tree
   together, so the Tab key and a screen reader agree about what is on the
   page. React 18 does not know the attribute, so it is spread as a string. */
const INERT = { inert: '' } as Record<string, string>;
/* Pull down to refresh. The deck takes every vertical drag for itself, so on a
   deck page the phone's own pull to refresh never sees the gesture. Safari has
   no way to hand over only the downward half of it, so the deck does the job
   itself, on the first slide alone. Pages that scroll keep the phone's own. */
const PULL_DISTANCE = 120; // px of finger travel that asks for a refresh
const PULL_MIN_MS = 300; // a flick is a slide gesture that ran out of slides, not a pull
const PULL_REST_MS = 500; // time on the first slide before a pull can start one
const PULL_CHIP = 44; // px, the size of the round marker that follows the finger
const PAGE_LOCK_MS = 420; // gesture cooldown while a slide pages inside itself

/* `overlay` renders above the track, inside the deck's context but outside any
   slide, so it stays put while slides travel past it (the journey rail on
   Home). It must not take pointer events outside its own controls. */
const SlideDeck: React.FC<{ slides: DeckSlide[]; overlay?: React.ReactNode; underlay?: React.ReactNode }> = ({
  slides,
  overlay,
  underlay,
}) => {
  const prefersReduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [slideH, setSlideH] = useState(0);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const indexRef = useRef(0);
  const lockedRef = useRef(false);
  const accRef = useRef(0);
  const lastWheelRef = useRef(0);
  const waitQuietRef = useRef(false);
  const lastSizeRef = useRef(Infinity);
  const lockStartRef = useRef(0);
  const queuedRef = useRef<1 | -1 | 0>(0);
  const stepRef = useRef<((dir: 1 | -1) => void) | null>(null);
  const touchYRef = useRef<number | null>(null);
  const touchXRef = useRef(0);
  const touchTimeRef = useRef(0);
  const consumedRef = useRef(false);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const canPullRef = useRef(false); // this gesture started at rest on the first slide
  const pullingRef = useRef(false);
  const restedAtRef = useRef(-Infinity); // when the deck last finished a move
  const pull = useMotionValue(0); // 0 at rest, 1 far enough to refresh
  const pullY = useTransform(pull, [0, 1, 1.5], [-PULL_CHIP - 8, 28, 44]);
  const pullTurn = useTransform(pull, [0, 1], [-200, 0]);
  const pullInk = useTransform(pull, [0.9, 1], ['#55657a', '#b45309']);

  const unlockTimerRef = useRef(0);
  const count = slides.length;

  /* Each slide element, for moving focus and for measuring overflow. */
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  /* A slide whose content has outgrown one screen — at 200% text, say —
     scrolls inside itself like a declared scrollable one instead of clipping.
     Measured from rendered boxes: the fit ladder scales paint, not layout, so
     scrollHeight would report overflow that is not there. */
  const [overflowing, setOverflowing] = useState<boolean[]>([]);

  /* The scrollable slide under an event, if any, and whether it still has
     room to scroll the way the reader is going. */
  const innerScroller = useCallback((target: EventTarget | null): HTMLElement | null => {
    let el = target as HTMLElement | null;
    while (el && el !== wrapRef.current) {
      if (el.dataset && el.dataset.deckScrollable === 'true') return el;
      el = el.parentElement;
    }
    return null;
  }, []);

  const hasRoom = (el: HTMLElement, direction: 1 | -1) =>
    direction > 0
      ? Math.ceil(el.scrollTop + el.clientHeight) < el.scrollHeight - 1
      : el.scrollTop > 1;

  /* The stops a scrollable slide can rest at: the top, the end, and any
     [data-deck-break] the content declares. A break marks a real boundary in
     the content — the start of a form's second half, say — so a gesture never
     leaves the reader mid-field. Content that declares none is divided into
     even screenfuls instead. */
  const scrollStops = (el: HTMLElement): number[] => {
    const max = el.scrollHeight - el.clientHeight;
    const declared = Array.from(el.querySelectorAll<HTMLElement>('[data-deck-break]')).map(
      (b) => b.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop,
    );
    const pages = Math.max(1, Math.ceil(el.scrollHeight / el.clientHeight) - 1);
    const raw = declared.length
      ? declared
      : Array.from({ length: pages }, (_, i) => ((i + 1) * max) / pages);
    const stops = [0, ...raw.map((v) => Math.max(0, Math.min(max, Math.round(v)))), max];
    return Array.from(new Set(stops)).sort((a, b) => a - b);
  };

  /* A slide that scrolls inside itself moves one stop per gesture rather than
     dragging freely, so a long panel reads as a small run of full views
     instead of an unbounded scroll. */
  const pageScroll = useCallback(
    (el: HTMLElement, direction: 1 | -1) => {
      const stops = scrollStops(el);
      const here = el.scrollTop;
      const target =
        direction > 0
          ? (stops.find((v) => v > here + 4) ?? stops[stops.length - 1])
          : ([...stops].reverse().find((v) => v < here - 4) ?? 0);
      el.scrollTo({ top: target, behavior: prefersReduced ? 'auto' : 'smooth' });
      recolourSlide(); // a full new view, so to the reader it is a new slide
      lockedRef.current = true; // ignore the tail of the same gesture
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = window.setTimeout(() => {
        lockedRef.current = false;
        restedAtRef.current = performance.now();
      }, PAGE_LOCK_MS);
    },
    [prefersReduced],
  );

  const releaseLock = useCallback(() => {
    lockedRef.current = false;
    restedAtRef.current = performance.now();
    waitQuietRef.current = true;
    accRef.current = 0;
    lastSizeRef.current = Infinity; // nothing to compare the first event against
    const queued = queuedRef.current;
    queuedRef.current = 0;
    if (queued) stepRef.current?.(queued);
  }, []);

  /* Track the wrapper's own height, not just window resizes — mobile URL-bar
     show/hide and browser-chrome changes move 100dvh without a resize event,
     and a stale slide height would let content spill past a slide edge. */
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setSlideH(el.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const goTo = useCallback(
    (i: number) => {
      const target = Math.max(0, Math.min(count - 1, i));
      if (target === indexRef.current) return;
      lockedRef.current = true;
      lockStartRef.current = performance.now();
      lastSizeRef.current = Infinity;
      setDir(target > indexRef.current ? 1 : -1);
      indexRef.current = target;
      setIndex(target);
      // onAnimationComplete is the normal way out of the lock, but it never
      // fires if the transition is interrupted or the tab is hidden mid-slide.
      // Without this fallback the deck would stay locked and stop responding.
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = window.setTimeout(releaseLock, 1600);
    },
    [count, releaseLock],
  );

  const step = useCallback((dir: 1 | -1) => goTo(indexRef.current + dir), [goTo]);
  // releaseLock is defined above step and takes any queued push through this.
  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  /* Wheel / trackpad: swallow every event, advance once per gesture.
     After a slide lands, a trackpad is usually still coasting, and letting that
     coast through would skip slides. Waiting for the stream to fall silent is
     the wrong cure though — a held mouse wheel and a second deliberate flick
     never go silent either, so the deck used to sit dead through both. What
     separates them is shape, not silence: inertia only ever decays, so a large
     event that is not smaller than the one before it is a real push. */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      const gap = now - lastWheelRef.current;
      lastWheelRef.current = now;
      // Firefox reports lines and some setups report pages; without this a
      // notch reads as deltaY 3 and the deck needs a dozen of them to move.
      const dy =
        e.deltaMode === 1 ? e.deltaY * LINE_HEIGHT
        : e.deltaMode === 2 ? e.deltaY * el.clientHeight
        : e.deltaY;
      const size = Math.abs(dy);

      /* Asking for the next slide while this one is still travelling is a
         deliberate act, and dropping it is what makes a deck feel deaf. Hold
         one step and take it the moment the slide lands. */
      if (lockedRef.current) {
        const pushing = size >= PUSH_DELTA && size >= lastSizeRef.current;
        lastSizeRef.current = size;
        if (pushing && now - lockStartRef.current >= PUSH_GRACE) queuedRef.current = dy > 0 ? 1 : -1;
        return;
      }

      if (waitQuietRef.current) {
        const pushing = size >= PUSH_DELTA && size >= lastSizeRef.current;
        lastSizeRef.current = size;
        if (gap < QUIET_GAP && !pushing) return;
        waitQuietRef.current = false;
        accRef.current = 0;
      }

      accRef.current = gap < WHEEL_GESTURE_GAP ? accRef.current + dy : dy;
      if (Math.abs(accRef.current) >= WHEEL_THRESHOLD) {
        const dir: 1 | -1 = accRef.current > 0 ? 1 : -1;
        accRef.current = 0;
        const scroller = innerScroller(e.target);
        if (scroller && hasRoom(scroller, dir)) {
          pageScroll(scroller, dir);
          return;
        }
        step(dir);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [step, innerScroller, pageScroll]);

  /* Touch / pen swipe, via Pointer Events.
     The old touchstart/touchend pair silently did nothing on Android: with the
     default touch-action the browser claims a vertical drag as an attempted
     scroll and ends the sequence with touchcancel, so touchend never fired.
     Pointer events + touch-action: none on the wrapper keep the gesture ours
     on both engines. Mouse drags stay excluded — the wheel handles desktop. */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const endPull = () => {
      if (!pullingRef.current) return;
      pullingRef.current = false;
      animate(pull, 0, { duration: prefersReduced ? 0 : 0.25, ease: 'easeOut' });
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const secondFinger = touchYRef.current !== null;
      endPull();
      touchYRef.current = e.clientY;
      touchXRef.current = e.clientX;
      touchTimeRef.current = performance.now();
      consumedRef.current = false;
      scrollerRef.current = innerScroller(e.target);
      canPullRef.current =
        !secondFinger &&
        indexRef.current === 0 &&
        !lockedRef.current &&
        performance.now() - restedAtRef.current > PULL_REST_MS &&
        !(scrollerRef.current && hasRoom(scrollerRef.current, -1));
    };

    /* Acting here rather than on pointerup is most of what makes the deck feel
       quick: the slide is already moving under the reader's thumb instead of
       waiting for them to lift it. One move per gesture — `consumed` keeps the
       rest of the drag from stacking up more. */
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const startY = touchYRef.current;
      if (startY !== null && pullingRef.current) {
        pull.set(Math.max(0, Math.min(1.5, (e.clientY - startY) / PULL_DISTANCE)));
        return;
      }
      if (startY === null || consumedRef.current || lockedRef.current) return;
      const dy = startY - e.clientY;
      const travel = Math.abs(dy);
      // A sideways drag belongs to the router, which moves between pages. Both
      // gestures demand their own axis dominate, so only one can ever fire.
      if (travel < Math.abs(touchXRef.current - e.clientX) * AXIS_DOMINANCE) return;
      const speed = travel / Math.max(1, performance.now() - touchTimeRef.current);
      if (travel < SWIPE_THRESHOLD && !(travel >= FLICK_DISTANCE && speed >= FLICK_VELOCITY)) return;
      consumedRef.current = true;
      const direction: 1 | -1 = dy > 0 ? 1 : -1;
      // Inside a scrollable slide, a swipe turns its next screenful before it
      // is allowed to leave the slide at all.
      const scroller = scrollerRef.current;
      if (scroller && hasRoom(scroller, direction)) {
        pageScroll(scroller, direction);
        return;
      }
      if (direction < 0 && canPullRef.current) {
        pullingRef.current = true;
        pull.stop(); // still springing back from the last one, perhaps
        pull.set(travel / PULL_DISTANCE);
        return;
      }
      step(direction);
    };

    const onCancel = () => {
      /* A reader swiping back up the slides keeps swiping for a beat after the
         first one arrives. The rest period starts over with every such swipe,
         so only a pause, then a pull, refreshes. */
      if (consumedRef.current && !pullingRef.current) restedAtRef.current = performance.now();
      endPull();
      touchYRef.current = null;
      scrollerRef.current = null;
      consumedRef.current = false;
      canPullRef.current = false;
    };

    const onUp = () => {
      if (pullingRef.current && pull.get() >= 1 && performance.now() - touchTimeRef.current >= PULL_MIN_MS) {
        pullingRef.current = false;
        pull.set(1); // the marker stays put until the fresh page replaces it
        window.location.reload();
      }
      onCancel();
    };
    // Belt and braces for engines that still try to pan or rubber-band the
    // page from inside the deck (old iOS Safari quirks, pull-to-refresh).
    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault(); // we drive every pan ourselves
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [step, innerScroller, pageScroll, pull, prefersReduced]);

  /* The bars above and below the deck are not the deck's, so a pull that starts
     on one is the phone's own. Past the first slide it must not refresh. */
  useEffect(() => {
    if (index === 0) return;
    const root = document.documentElement;
    root.style.overscrollBehaviorY = 'none';
    return () => { root.style.overscrollBehaviorY = ''; };
  }, [index]);

  /* Keyboard. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      )
        return;
      switch (e.key) {
        case 'ArrowDown':
        case 'PageDown':
          e.preventDefault();
          step(1);
          break;
        case ' ':
          e.preventDefault();
          step(e.shiftKey ? -1 : 1);
          break;
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault();
          step(-1);
          break;
        case 'Home':
          e.preventDefault();
          goTo(0);
          break;
        case 'End':
          e.preventDefault();
          goTo(count - 1);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, goTo, count]);

  const unlock = useCallback(() => {
    window.clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = window.setTimeout(releaseLock, UNLOCK_DELAY);
  }, [releaseLock]);

  useEffect(() => () => window.clearTimeout(unlockTimerRef.current), []);

  useEffect(() => {
    const measure = () => {
      const next = sectionRefs.current.map((sec) => {
        if (!sec) return false;
        const sr = sec.getBoundingClientRect();
        const cs = getComputedStyle(sec);
        const top = sr.top + (parseFloat(cs.paddingTop) || 0);
        const bottom = sr.bottom - (parseFloat(cs.paddingBottom) || 0);
        let over = false;
        sec.querySelectorAll<HTMLElement>('*').forEach((el) => {
          // Decorative glows deliberately run past the edge; only content counts.
          if (over || getComputedStyle(el).pointerEvents === 'none') return;
          const b = el.getBoundingClientRect();
          if (b.height > 0 && (b.bottom > bottom + 2 || b.top < top - 2)) over = true;
        });
        return over;
      });
      setOverflowing((prev) => (prev.length === next.length && prev.every((v, k) => v === next[k]) ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    sectionRefs.current.forEach((sec) => sec && Array.from(sec.children).forEach((c) => ro.observe(c)));
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [count, slideH]);

  /* Announce the slide that just opened and move focus into it, so Tab
     continues from its top and a screen reader reads from there. Not on
     mount: the first slide needs no announcing, and taking focus on load
     would take it from wherever the reader had put it. */
  const [announce, setAnnounce] = useState('');
  const prevIndex = useRef(index);
  const label = slides[index]?.label ?? '';
  const ownRecolour = !!slides[index]?.ownRecolour;
  useEffect(() => {
    if (prevIndex.current === index) return;
    prevIndex.current = index;
    recolourSlide(ownRecolour);
    warp(dir === 1 ? 1 : -1); // the particle field behind the page jumps with the slide
    setAnnounce(`Slide ${index + 1} of ${count}: ${label}`);
    // preventScroll: a native scroll here would offset the transformed track.
    sectionRefs.current[index]?.focus({ preventScroll: true });
  }, [index, count, label, dir, ownRecolour]);

  return (
    <DeckContext.Provider value={{ goTo, index, count, dir, slideH }}>
      <div
        ref={wrapRef}
        className="relative w-full overflow-hidden"
        /* --deck-slide is the measured height of one slide. Content inside a
           scrollable slide uses it to size itself in whole screenfuls, so the
           slide reads as an exact run of full views rather than a free scroll. */
        style={{
          height: 'calc(100dvh - var(--chrome-top) - var(--chrome-bottom))',
          touchAction: 'none',
          overscrollBehavior: 'none',
          ...({ '--deck-slide': slideH ? `${slideH}px` : '100%' } as React.CSSProperties),
        }}
        /* Focus-triggered auto-scroll would silently offset the hidden-overflow
           wrapper and desync it from the transform — pin it back. */
        onScroll={(e) => {
          e.currentTarget.scrollTop = 0;
        }}
      >
        <motion.div
          /* z-10 keeps the track above the underlay, which comes later in the
             markup so the track stays the wrapper's first child. */
          className="relative z-10 w-full"
          animate={{ y: slideH ? -index * slideH : 0 }}
          /* Expo-out: nearly all of the travel happens in the first third, so
             the slide answers the gesture instantly and then settles. */
          transition={
            prefersReduced ? { duration: 0 } : { duration: SLIDE_MS / 1000, ease: [0.16, 1, 0.3, 1] }
          }
          onAnimationComplete={unlock}
        >
          {slides.map((s, i) => (
            <motion.section
              key={s.label}
              ref={(el: HTMLElement | null) => {
                sectionRefs.current[i] = el;
              }}
              aria-label={s.label}
              aria-hidden={i !== index}
              tabIndex={-1}
              {...(i !== index ? INERT : {})}
              data-deck-scrollable={s.scrollable || overflowing[i] ? 'true' : undefined}
              className={`deck-slide w-full ${s.scrollable || overflowing[i] ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'}`}
              /* Only the slide in focus is at full strength. Its neighbours are
                 seen for a few hundred ms as they pass, and dimming them reads
                 as depth — it is the one accent a deck can afford, since a
                 transform here would move the geometry the wick is measured on. */
              animate={{ opacity: i === index ? 1 : 0.45 }}
              /* Faster than the travel on purpose: an expo-out slide is nearly
                 home in a third of its duration, and a fade still climbing at
                 that point reads as washed out rather than as arriving. */
              transition={prefersReduced ? { duration: 0 } : { duration: 0.22, ease: 'easeOut' }}
              style={{
                height: slideH || '100%',
                /* touch-action does not inherit: without this the browser
                   pans the slide itself, swallows the gesture at either end,
                   and the deck never sees the swipe that should leave it. */
                ...(s.scrollable || overflowing[i] ? { touchAction: 'none', overscrollBehavior: 'contain' } : null),
              }}
            >
              <SlideIndexContext.Provider value={i}>{s.node}</SlideIndexContext.Provider>
            </motion.section>
          ))}
        </motion.div>
        {/* Sits behind every slide and stays still while they travel over it
            (the particle field on Home). */}
        {underlay}
        {overlay}
        <motion.div
          aria-hidden="true"
          data-pull-marker
          className="pointer-events-none absolute left-1/2 top-0 z-50 flex items-center justify-center rounded-full bg-white"
          style={{
            y: pullY,
            rotate: pullTurn,
            color: pullInk,
            width: PULL_CHIP,
            height: PULL_CHIP,
            marginLeft: -PULL_CHIP / 2,
            boxShadow: '0 4px 14px rgba(15,23,42,0.22)',
          }}
        >
          <RotateCw size={20} strokeWidth={2.5} />
        </motion.div>
        <p className="sr-only">Use the arrow keys, or swipe, to move between slides.</p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announce}
        </p>

      </div>
    </DeckContext.Provider>
  );
};

/**
 * A decorative layer that moves at a different rate to the slide it sits in,
 * so the deck reads as having depth rather than as flat panes swapping.
 *
 * `depth` is how much the layer LAGS the track, 0 to 1. At 0 it is welded to
 * the slide and nothing changes. At 1 it is effectively stationary in the
 * viewport while the slide moves past it. Small values are the useful range:
 * past about 0.35 the layer visibly detaches and the effect turns into a
 * distraction, which on a consultancy site costs more than it earns.
 *
 * Three things this deliberately does NOT do:
 *  - add any listener. It reads the deck's existing index and derives from it.
 *    The wheel/touch engine is tuned and has hard-won platform fixes in it;
 *    a second thing sampling those events is how that tuning gets lost.
 *  - move under prefers-reduced-motion. Parallax is the exact vestibular
 *    trigger that setting exists for, so it collapses to a plain div.
 *  - take pointer events. The deck's overflow measurement skips
 *    pointer-events:none subtrees on purpose, so a layer that swallowed
 *    clicks would also start counting as content and change slide sizing.
 */
export const DeckParallax: React.FC<{
  depth?: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ depth = 0.2, className, style, children }) => {
  const deck = useContext(DeckContext);
  const mySlide = useContext(SlideIndexContext);
  const prefersReduced = useReducedMotion();

  // Outside a deck, or with motion reduced, this is a plain wrapper. Home
  // renders the same band in both deck and long-scroll modes, so the
  // pass-through has to keep the geometry identical.
  if (!deck || prefersReduced || !deck.slideH) {
    return (
      <div aria-hidden="true" className={className} style={{ ...style, pointerEvents: 'none' }}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      aria-hidden="true"
      className={className}
      style={{ ...style, pointerEvents: 'none', willChange: 'transform' }}
      /* Zero when this slide is the one on screen, so the layer always
         settles where the designer put it. It only departs while the deck
         is travelling, which is the whole of the effect. */
      animate={{ y: (deck.index - mySlide) * deck.slideH * depth }}
      /* Same curve and duration as the track. Different magnitude is what
         makes it parallax; a different curve would just look out of sync. */
      transition={{ duration: SLIDE_MS / 1000, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
};

/* A small deterministic wobble, so pieces on the same bearing do not tilt
   identically. Direction and distance are measured, not seeded — only this
   jitter is. */
const frac = (n: number) => n - Math.floor(n);
const tiltFor = (seed: number) => (frac(Math.sin((seed + 1) * 39.425) * 24634.6345) - 0.5) * 18;

/**
 * A piece that returns from the periphery as its slide arrives — a slow
 * explosion running backwards.
 *
 * Direction is RADIAL and measured, not random: each piece is thrown along
 * the bearing from the slide's centre through its own centre, so something
 * sitting left of the midline comes back from the left, something above comes
 * back from above, and a corner piece returns diagonally. A seeded direction
 * (the first version of this) had pieces arriving from wherever the hash
 * pointed, which is why it never looked like one object coming apart — the
 * trajectories had no relationship to the layout.
 *
 * Distance scales with how far out the piece already sits, so edge content
 * travels further than something near the middle, the way it would if the
 * whole slide had burst from its centre.
 *
 * Measurement uses offsetWidth/Height and a rect comparison taken while the
 * piece is at rest. It is redone on resize, because the bearing is a property
 * of the layout and the layout changes with the viewport.
 */
export const DeckAssemble: React.FC<{
  /** Only jitters the tilt; direction and distance come from the layout. */
  seed?: number;
  /** Peak distance from home, in px, for a piece at the slide's edge. */
  spread?: number;
  /**
   * Override the measured bearing. A full-width block centres on the slide,
   * so it has no bearing of its own to measure — a footer is the obvious
   * case, and it should rise from the bottom rather than pick a fallback.
   */
  from?: 'auto' | 'bottom' | 'top' | 'left' | 'right';
  /**
   * Never pass `deck-fit` here. This component animates `scale` on the element
   * this class lands on, and Framer Motion writes that transform inline, where
   * it beats the stylesheet rule the fit ladder is written as - the slide then
   * renders at scale 1 while active instead of its rung, and silently spills.
   * A `transform` also leaves the parent reserving the UNSCALED height, so the
   * fit class belongs on a wrapper AROUND this component, never on a child.
   */
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ seed = 0, spread = 560, from = 'auto', className, style, children }) => {
  const deck = useContext(DeckContext);
  const mySlide = useContext(SlideIndexContext);
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [vec, setVec] = useState<{ x: number; y: number } | null>(null);

  const active = !!deck && deck.index === mySlide;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced) return;
    const measure = () => {
      const slide = el.closest('.deck-slide') as HTMLElement | null;
      if (!slide || !el.offsetWidth) return;
      const sr = slide.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      /* er already carries whatever transform is applied right now, so the
         piece's resting centre is recovered by subtracting it. Reading
         offsetLeft instead would mean walking an offsetParent chain that does
         not reliably stop at the slide. */
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      /* er carries the transform currently applied, so the resting centre is
         recovered by subtracting the translation. Scale needs no correction:
         transform-origin is the default 50% 50%, which leaves the centre
         fixed. */
      const cx = er.left - m.m41 + er.width / 2 - (sr.left + sr.width / 2);
      const cy = er.top - m.m42 + er.height / 2 - (sr.top + sr.height / 2);
      /* Emphasise the horizontal before taking the bearing. A form panel is
         narrow and tall: its left-column fields sit maybe 150px left of centre
         while spanning 600px vertically, so a raw bearing is almost entirely
         vertical and the fields appear to arrive from nowhere in particular.
         Weighting x makes "left of the midline" actually read as coming from
         the left, without flattening a genuinely vertical stack to sideways. */
      const EMPHASIS = 2.4;
      const ex = cx * EMPHASIS;
      const r = Math.hypot(ex, cy);
      const FIXED: Record<string, [number, number]> = {
        bottom: [0, 1], top: [0, -1], left: [-1, 0], right: [1, 0],
      };
      const fixed = FIXED[from];
      // Dead centre has no bearing of its own; send it straight up.
      const ux = fixed ? fixed[0] : r < 1 ? 0 : ex / r;
      const uy = fixed ? fixed[1] : r < 1 ? -1 : cy / r;
      const maxR = Math.hypot(sr.width, sr.height) / 2 || 1;
      /* A forced bearing gets the full throw: it was chosen precisely because
         the piece sits near the middle, where the measured reach would be at
         its smallest and the movement barely visible. */
      const trueR = Math.hypot(cx, cy);
      const reach = fixed ? spread : spread * Math.min(1, Math.max(0.45, trueR / maxR));
      setVec({ x: ux * reach, y: uy * reach });
    };
    measure();
    /* Observe the SLIDE as well as the piece. The deck measures and sets its
       slide height after mount, so a bearing taken on first layout is computed
       against a slide that has not reached its final size — every piece then
       reports a resting centre near the middle and the radial direction is
       meaningless. Watching only the piece misses this entirely, because the
       piece's own box need not change when the slide's does. */
    const slide = el.closest('.deck-slide');
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (slide) ro.observe(slide);
    window.addEventListener('resize', measure);
    // Fonts and images land after first paint and move things.
    const late = [window.setTimeout(measure, 250), window.setTimeout(measure, 900)];
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      late.forEach(window.clearTimeout);
    };
  }, [spread, from, prefersReduced, deck?.slideH]);

  if (!deck || prefersReduced) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  /* Before the first measurement the piece sits at home — that is deliberate,
     since the measurement needs a resting element to read. */
  const away = !active && vec;

  return (
    <motion.div
      ref={ref}
      /* Tagged so this component's pieces can be told apart from the other
         animation systems sharing a slide — ScrollReveal wrappers and the
         parallax layers also carry transforms, and a verification that cannot
         separate them measures all three and concludes nothing. */
      data-assemble=""
      className={className}
      style={{ ...style, willChange: 'transform', pointerEvents: active ? undefined : 'none' }}
      initial={false}
      animate={
        away
          ? { x: vec.x, y: vec.y, rotate: tiltFor(seed), scale: 0.82, opacity: 0 }
          : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }
      }
      transition={{
        duration: active ? 0.78 : 0.3,
        ease: active ? [0.16, 1, 0.3, 1] : 'easeIn',
        delay: active ? (seed % 5) * 0.06 : 0,
      }}
    >
      {children}
    </motion.div>
  );
};

export default SlideDeck;

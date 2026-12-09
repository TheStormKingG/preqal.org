import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, CheckSquare } from 'lucide-react';
import { motion, useScroll, useTransform, useReducedMotion, useMotionValueEvent } from 'framer-motion';
import ScrollReveal from '../components/ui/ScrollReveal';
import SEO from '../components/SEO';
import { getProfessionalServiceSchema } from '../seo/pageSchemas';
import Footer from '../components/Footer';
import TiltCard from '../components/TiltCard';
import ColourRipple, { greyPage, colourPage, rippleColour, rippleSupported } from '../components/ColourRipple';
import SlideDeck, { useDeck, useBelowWidth, DeckParallax, DeckAssemble, type DeckSlide } from '../components/SlideDeck';
import { wickEntry, wickExit, wickDraw, type WickSegment, type WickStage } from '../lib/wickRun';
import { cubicBezier, parseCubicBezier } from '../lib/cubicBezier';
import { useWhatsApp, whatsAppLink, trackWhatsAppClick, heroWhatsAppLink, WhatsAppIcon, type WhatsAppServiceKey } from '../components/WhatsAppContact';
import { trackEvent } from '../src/analytics/ga';
import { href } from '../lib/paths';

const springBtn = { type: 'spring', stiffness: 340, damping: 22 } as const;

/* ─── The journey: one Guyanese entrepreneur, five phases, five services ───
   Five, not six: QHSE Control is a sixth service but not a journey phase, so
   it is deliberately absent from this deck. The count of services lives in
   SERVICE_PAGES; this list is the journey only. ─────────────────────────── */
interface Phase {
  number: string;
  chapter: string;
  headline: React.ReactNode;
  story: string;
  serviceName: string;
  servicePromise: string;
  deliverables: string[];
  ctaLabel: string;
  waKey: WhatsAppServiceKey;
  /* The stem of the HD photograph, with no width suffix and no extension. */
  img: string;
  imgAlt: string;
  imgPos?: string;
}

const PHASES: Phase[] = [
  {
    number: '01',
    chapter: 'The Idea',
    headline: <>It starts at your <em style={{ color: '#b45309' }}>kitchen table.</em></>,
    story:
      'Great businesses begin with a skill nobody can copy. Everything changes when a banker reads your plan and nods.',
    serviceName: 'Business Plan',
    servicePromise: 'A plan your bank can say yes to. GY$45,000.',
    deliverables: ['Bank-ready business plan', 'Cash-flow map', 'Compliance roadmap'],
    ctaLabel: 'Get your Business Plan',
    waKey: 'business-plan',
    img: 'service-photos/business-plan/planning.9c7729f4',
    imgAlt: 'Three colleagues around a boardroom table with laptops open, working through a plan.',
  },
  {
    number: '02',
    chapter: 'The Look',
    headline: <>Now, see it <em style={{ color: '#b45309' }}>clearly.</em></>,
    story:
      'You are too close to your business to see its gaps. Five days with us, fully online, shows you everything.',
    serviceName: 'Risk Scan™',
    servicePromise: 'A full virtual audit in five days. From GY$30,000.',
    deliverables: ['ISO 9001 gap analysis', 'Quality policy + organisation chart', 'Plain-language recommendations'],
    ctaLabel: 'Book the Risk Scan',
    waKey: 'risk-scan',
    img: 'service-photos/risk-scan/review.5f66c849',
    imgAlt: 'A team leaning over laptops together, going through the records of a business.',
  },
  {
    number: '03',
    chapter: 'The Build',
    headline: <>Then we build it <em style={{ color: '#b45309' }}>together.</em></>,
    story:
      'Imagine greeting your auditors calmly because you already passed a practice run.',
    serviceName: 'Systems Builder™',
    servicePromise: 'Walk in knowing how your audit ends. From GY$50,000 a month.',
    deliverables: ['Plain-language SOPs', 'Internal auditor training', 'Mock certification audit'],
    ctaLabel: 'Start the 9-month build',
    waKey: 'systems-builder',
    img: 'service-photos/systems-builder/buildout.6214a351',
    imgAlt: 'A room of colleagues seated around a table while one of them walks them through the work.',
  },
  {
    number: '04',
    chapter: 'The Standard',
    headline: <>Pass the audit. <em style={{ color: '#b45309' }}>Keep the standard.</em></>,
    story:
      'Systems drift and standards change. We stay beside you so every audit feels ordinary.',
    serviceName: 'Certified Care™',
    servicePromise: 'Stay certified. From GY$25,000 a month.',
    deliverables: ['Monthly system upkeep', 'Annual internal audit', 'Surveillance-visit support'],
    ctaLabel: 'Stay certified',
    waKey: 'certified-care',
    img: 'service-photos/certified-care/upkeep.3dd67939',
    imgAlt: 'A worker in a hairnet checking and packing goods on a factory floor that is still running.',
  },
  {
    number: '05',
    chapter: 'The Export',
    headline: <>Your label <em style={{ color: '#b45309' }}>crosses the sea.</em></>,
    story:
      'Three gates stand between you and the world. Beyond them, buyers trust a label that says Made in Guyana.',
    serviceName: 'Export-Ready™',
    servicePromise: 'From unregulated to export certified.',
    deliverables: ['HACCP foundation', 'ISO 22000 system', 'GFSI certificate'],
    ctaLabel: 'Start Export-Ready™',
    waKey: 'export-ready',
    img: 'service-photos/export-ready/flock.c6e8d984',
    imgAlt: 'A hen in close focus on a farm, with the rest of the flock behind her.',
  },
];

/* Measured, not guessed: the frame is 358px at 390, 448 at 480, 592 at 640,
   852 at 900, and on the desktop it runs 448 at 1024 up to a 520 cap that
   holds at every width above it. The gutter is 32px below 640 and 48px from
   there to 1023, which the single calc the old value used got wrong at phone
   widths. These are layout widths and nothing inflates them: Home renders its
   phases inside SlideDeck at every width, so `still` below is always true and
   the y/scale transforms never reach the picture. */
const PHASE_MEDIA_SIZES =
  '(min-width: 1024px) 520px, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)';

/* ─── Subtle scroll-parallax image frame ─── */
/* `near` is deck-only: every slide is mounted at once, so without it all five
   phase pictures (~350KB) download on arrival, ahead of anything the reader
   can see. The frame keeps its size either way, so nothing shifts when the
   picture arrives a slide early. */
const ParallaxImage: React.FC<{ src: string; alt: string; pos?: string; deck?: boolean; near?: boolean }> = ({
  src,
  alt,
  pos,
  deck,
  near = true,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [1.1, 1.04, 1.1]);
  const still = deck || prefersReduced;

  return (
    <TiltCard className="phase-media">
    <div ref={ref} className="absolute inset-0">
      {near && (
        <picture>
        {/* Each phase names the same photograph its service page leads with,
            from the HD set, so the journey and the page a phase sends you to
            agree. The frame is 2:1 on a phone, 16:9 on a tablet and 4:3 on
            the desktop; the sources are 3:2 and centre-crop cleanly in all
            three, which is why no phase sets imgPos. */}
        <source
          type="image/avif"
          srcSet={`${import.meta.env.BASE_URL}${src}-800.avif 800w, ${import.meta.env.BASE_URL}${src}-1200.avif 1200w, ${import.meta.env.BASE_URL}${src}-1600.avif 1600w`}
          sizes={PHASE_MEDIA_SIZES}
        />
        <source
          type="image/webp"
          srcSet={`${import.meta.env.BASE_URL}${src}-800.webp 800w, ${import.meta.env.BASE_URL}${src}-1200.webp 1200w, ${import.meta.env.BASE_URL}${src}-1600.webp 1600w`}
          sizes={PHASE_MEDIA_SIZES}
        />
        <motion.img
          src={`${import.meta.env.BASE_URL}${src}-1200.jpg`}
          alt={alt}
          className="absolute inset-0 w-full h-full object-cover"
          style={still ? { objectPosition: pos } : { y, scale, objectPosition: pos }}
          loading="lazy"
          decoding="async"
          width="560"
          height="420"
        />
        </picture>
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(160deg, rgba(245,158,11,0.08) 0%, transparent 50%, rgba(15,23,42,0.16) 100%)' }}
      />
    </div>
    </TiltCard>
  );
};

/* ─── One phase of the journey ───
   Scroll mode (mobile/tablet): Skiper-style scroll ignition — each phase
   starts ghosted and "lights up" as the amber journey line reaches it,
   scrubbed to scroll position.
   Deck mode (desktop slides): there is no page scroll to scrub, so the phase
   renders lit and plays a simple entrance when its slide arrives. */
const PhaseSection: React.FC<{
  phase: Phase;
  index: number;
  deck?: boolean;
  /* Deck only — the wick measures the badge and pops it on arrival. */
  badgeRef?: React.Ref<HTMLDivElement>;
  pop?: 'hidden' | 'shown';
  burst?: boolean;
  /* Deck only — whether this slide is the open one or next to it. */
  near?: boolean;
}> = ({ phase, index, deck, badgeRef, pop = 'shown', burst, near = true }) => {
  const flip = index % 2 === 1;
  const ref = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const [lit, setLit] = useState(false);

  // 0 → 1 as the section travels from below the fold to mid-viewport
  const { scrollYProgress: ignite } = useScroll({
    target: ref,
    offset: ['start 0.92', 'start 0.42'],
  });

  const contentOpacity = useTransform(ignite, [0, 1], [0.25, 1]);
  const contentY = useTransform(ignite, [0, 1], [36, 0]);
  const imgFilter = useTransform(ignite, (v) => `grayscale(${Math.round((1 - v) * 85)}%) brightness(${0.96 + v * 0.04})`);
  const imgOpacity = useTransform(ignite, [0, 1], [0.45, 1]);

  // Haptic tick the moment the wick reaches this node (Android/Samsung
  // Internet support navigator.vibrate; iOS silently ignores it).
  const wasLitRef = useRef(false);
  useMotionValueEvent(ignite, 'change', (v) => {
    if (deck) return;
    const nowLit = v > 0.66;
    if (nowLit && !wasLitRef.current) {
      try {
        navigator.vibrate?.(18);
      } catch {
        /* no haptics available */
      }
    }
    wasLitRef.current = nowLit;
    setLit(nowLit);
  });

  /* Deck: the phase lights when the flame reaches its badge, not before. The
     chapter label, the amber word in the headline and the photograph all wait
     for that one moment, so the slide lands as a single beat. */
  const isLit = deck ? pop === 'shown' : lit;
  const copyStyle = deck
    ? undefined
    : prefersReduced
      ? { opacity: contentOpacity }
      : { opacity: contentOpacity, y: contentY };
  /* Deck: where the colour ripple can run, the whole screen is grey until
     the ripple from the badge brings the colour back, photo included, so the
     photo needs no grey of its own. Elsewhere it keeps the older warm-up. */
  const imgStyle = deck
    ? rippleSupported() && !prefersReduced
      ? undefined
      : {
          filter: isLit ? 'grayscale(0) brightness(1)' : 'grayscale(0.8) brightness(0.95)',
          transition: prefersReduced ? 'none' : 'filter 1.1s ease-out',
        }
    : { filter: imgFilter, opacity: imgOpacity };

  return (
    <section ref={ref} id={`phase-${index + 1}`} className={`relative ${deck ? '' : 'py-14 sm:py-16'}`}>
      <div className={`flex flex-col lg:items-center gap-4 lg:gap-16 ${flip ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}>

        {/* Copy — scroll-scrubbed ignition.
            Desktop: both columns hug the centre line (left column right-aligned,
            right column left-aligned). Mobile: everything left-aligned. */}
        <motion.div
          data-phase-col="copy"
          className={`flex-1 min-w-0 ${flip ? '' : 'lg:text-right'}`}
          style={copyStyle}
          {...(deck
            ? {
                initial: { opacity: 0, y: prefersReduced ? 0 : 26 },
                whileInView: { opacity: 1, y: 0 },
                viewport: { once: true },
                transition: { duration: prefersReduced ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] as const },
              }
            : {})}
        >
          <div>
            <div className={`flex items-center gap-3 mb-3 lg:gap-4 lg:mb-5 ${flip ? '' : 'lg:flex-row-reverse'}`}>
              {deck ? (
                /* Deck: the badge is popped into place by the wick when the
                   burn reaches it (see PhaseSlide). Its resting style is the
                   visible one, so it still shows if the pop never plays. */
                <div ref={badgeRef} data-phase-badge className="relative h-12 w-12 lg:h-14 lg:w-14 flex-shrink-0">
                  {burst && (
                    <>
                      <span
                        aria-hidden="true"
                        className="wick-burst absolute rounded-2xl"
                        style={{ inset: -4, border: '2px solid rgba(245,158,11,0.85)' }}
                      />
                      <span
                        aria-hidden="true"
                        className="wick-burst wick-burst-late absolute rounded-2xl"
                        style={{ inset: -4, border: '1.5px solid rgba(251,191,36,0.6)' }}
                      />
                    </>
                  )}
                  <div
                    className="h-12 w-12 lg:h-14 lg:w-14 rounded-2xl flex items-center justify-center"
                    style={{
                      background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                      boxShadow: '4px 4px 14px rgba(217,119,6,0.45), -3px -3px 10px rgba(255,255,255,0.7), 0 0 24px rgba(245,158,11,0.35)',
                      transform: pop === 'hidden' ? 'scale(0.18)' : 'scale(1)',
                      opacity: pop === 'hidden' ? 0 : 1,
                      transition: prefersReduced
                        ? 'none'
                        : 'transform .5s cubic-bezier(0.34, 1.56, 0.64, 1), opacity .22s ease-out',
                    }}
                  >
                    <span className="text-base font-extrabold leading-none text-slate-900">{phase.number}</span>
                  </div>
                </div>
              ) : (
                <motion.div
                  animate={isLit ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="h-14 w-14 rounded-2xl flex flex-col items-center justify-center flex-shrink-0"
                  style={
                    isLit
                      ? {
                          background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                          boxShadow: '4px 4px 14px rgba(217,119,6,0.45), -3px -3px 10px rgba(255,255,255,0.7), 0 0 24px rgba(245,158,11,0.35)',
                          transition: 'background 0.4s ease, box-shadow 0.4s ease',
                        }
                      : {
                          background: '#e0e5ec',
                          boxShadow: 'inset 3px 3px 8px rgba(163,177,198,0.55), inset -3px -3px 8px rgba(255,255,255,0.85)',
                          transition: 'background 0.4s ease, box-shadow 0.4s ease',
                        }
                  }
                >
                  <span
                    className="text-base font-extrabold leading-none"
                    style={{ color: isLit ? '#ffffff' : '#94a3b8', transition: 'color 0.4s ease' }}
                  >
                    {phase.number}
                  </span>
                </motion.div>
              )}
              <p
                className="text-xs font-bold uppercase tracking-widest"
                style={{ color: isLit ? '#92400e' : '#55657a', transition: 'color 0.4s ease' }}
              >
                {phase.chapter}
              </p>
            </div>

            <DeckAssemble seed={index * 7 + 1} spread={520}>
            <h2
              data-lit={isLit}
              className="phase-head text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 leading-[1.15] lg:leading-[1.1] mb-2 lg:mb-4"
            >
              {phase.headline}
            </h2>
            <p className={`text-sm lg:text-base text-slate-500 leading-relaxed max-w-[480px] mb-4 lg:mb-6 ${flip ? '' : 'lg:ml-auto'}`}>{phase.story}</p>
            </DeckAssemble>

            {/* Service card — interior stays left-aligned for readability */}
            <DeckAssemble seed={index * 7 + 2} spread={520}>
            <motion.div
              whileHover={{ y: -4, boxShadow: '10px 12px 28px rgba(163,177,198,0.52), -5px -5px 18px rgba(255,255,255,0.95)' }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className={`rounded-2xl p-4 lg:p-6 max-w-[520px] text-left ${flip ? '' : 'lg:ml-auto'}`}
              style={{
                background: 'rgba(255,255,255,0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: '7px 8px 20px rgba(163,177,198,0.45), -4px -4px 14px rgba(255,255,255,0.9)',
                border: '1.5px solid rgba(255,255,255,0.92)',
              }}
            >
              {/* The card's own name is the link to its service page. "Learn
                  more" told a crawler nothing about where it led; the service
                  name is the phrase people actually search for. Styled to read
                  exactly as the heading did — only the hover gives it away. */}
              <h3 className="text-lg font-bold text-slate-900 mb-1">
                <Link
                  to={href(`/services/${phase.waKey}`)}
                  className="hover:text-amber-600 transition-colors"
                >
                  Preqal {phase.serviceName}
                </Link>
              </h3>
              <p className="text-sm text-slate-500 italic mb-3 lg:mb-4">"{phase.servicePromise}"</p>
              <div className="flex flex-col gap-1.5 lg:gap-2 mb-4 lg:mb-5">
                {phase.deliverables.map((d) => (
                  <div
                    key={d}
                    className="flex items-center gap-2.5 text-sm text-slate-600 px-3 py-1.5 lg:py-2 rounded-xl"
                    style={{ background: '#e0e5ec', boxShadow: 'inset 2px 2px 5px rgba(163,177,198,0.45), inset -2px -2px 5px rgba(255,255,255,0.8)' }}
                  >
                    <CheckSquare className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />
                    <span>{d}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }} transition={springBtn} className="inline-block">
                  <a
                    href={whatsAppLink(phase.waKey)}
                    onClick={() => trackWhatsAppClick(phase.waKey, 'home_phase_card')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-slate-900 font-bold text-sm"
                    style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '4px 4px 12px rgba(217,119,6,0.35), -2px -2px 8px rgba(255,255,255,0.6)' }}
                  >
                    <WhatsAppIcon className="h-4 w-4" /> {phase.ctaLabel}
                  </a>
                </motion.div>
                <Link
                  to={href(`/services/${phase.waKey}`)}
                  /* 44px tall so a thumb can hit it; the underline stays on the words. */
                  className="group inline-flex items-center min-h-[44px] text-sm font-semibold text-amber-600 hover:text-amber-900 transition-colors"
                >
                  {/* Five "Learn more"s tell a crawler nothing; the rest of the
                      sentence is there for it and for screen readers alike. */}
                  <span className="border-b border-amber-300/50 group-hover:border-amber-500 pb-0.5">Learn more</span>
                  <span className="sr-only"> about Preqal {phase.serviceName}</span>
                </Link>
              </div>
            </motion.div>
            </DeckAssemble>
          </div>
        </motion.div>

        {/* Image — desaturated until the journey line reaches it */}
        <motion.div
          data-phase-col="media"
          className="flex-1 min-w-0 w-full lg:max-w-[520px]"
          style={imgStyle}
          {...(deck
            ? {
                initial: { opacity: 0, y: prefersReduced ? 0 : 26 },
                whileInView: { opacity: 1, y: 0 },
                viewport: { once: true },
                transition: { duration: prefersReduced ? 0 : 0.55, delay: prefersReduced ? 0 : 0.1, ease: [0.22, 1, 0.36, 1] as const },
              }
            : {})}
        >
          {/* The image assembles; the column does not. Transforms on a child
              do not move the parent's layout box, so the media column's own
              rect — which the wick uses with the copy column's to find the
              gutter — is untouched. The badge lives in the copy column, so
              its measured centre is untouched too. That is the whole reason
              this is applied to the image rather than to the column. */}
          <DeckAssemble seed={index * 7 + 3} spread={620}>
            <ParallaxImage src={phase.img} alt={phase.imgAlt} pos={phase.imgPos} deck={deck} near={near} />
          </DeckAssemble>
        </motion.div>
      </div>
    </section>
  );
};

const PHASE_SLIDE_OFFSET = 1; // slide 0 is the hero; Phase 01 is slide 1

/* ─── The wick ───
   One road through the five numbered badges. It runs straight down the
   gutter between the copy and the image, and at each slide a short rounded
   branch turns off it into that slide's number, the way a station sits on a
   line. The bottom of one slide and the top of the next meet at the same
   point, so across the deck it is one line.

   The whole road is always there as a faint groove pressed into the page, so
   the reader can see where it goes. The flame fills the groove with amber.

   The flame stops at the number. Arriving, it burns in along the road and
   up the branch, gathering speed, and the badge lights: it pops, throws off
   two rings, the photograph warms from grey and the amber word in the
   headline lights. Then it rests there. Only when the reader moves on does
   the flame come back out of the badge and burn away along the road, and the
   next slide picks it up from the same point.

   The flame itself is the burnt line it leaves behind and a soft trail, led
   by a solid dot that rides the front and melts into the number box when it
   gets there (see WickDrop).

   The path is built in device pixels from the badge's measured position. */
const MOBILE_WICK_X = 10;  // px from the left edge, where the phone's wick has always run
const JOIN_BEND = 70;      // px over which the road eases from a slide's edge to its gutter
/* Timing (Stefan, 9 Dec 2026): from the move to colour fully back, the dot's
   run, the merge, the pop and the colour ripple together take 0.9s. */
const BURN_IN_MS = 200;    // flame travelling towards a badge
const BURN_IN_PHONE_MS = 140; // the phone's badge sits near the top, so the run in is short
const LIT_FIRST_MS = 100;  // a badge with no road to arrive along lights almost at once
const LEAVE_MS = 120;      // flame burning away from a badge as its slide is left
const BURST_MS = 600;      // how long the rings stay mounted
const IN_EASE = 'cubic-bezier(0.45, 0, 0.8, 0.6)';   // gathers speed into the badge
const OUT_EASE = 'cubic-bezier(0.4, 0, 0.9, 0.7)';   // gathers speed off the slide, to hand over
const MERGE_MS = 100;     // the dot melting into the number box once it reaches its edge
const DROP_R = 6.5;       // px, the dot that rides the front of the line
const TRAIL_LEN = 0.22;    // share of a stretch the soft trail covers

/* One stretch of wick: the burnt line, and while it burns, its soft trail.
   Both share one path and one timing, so the trail sits exactly on the end
   of the line it is drawing. The dot at the very front is WickDrop's.

   Dash arithmetic, with the path length normalised to 1. A dash of length L
   with offset o covers [-o, L - o]. Going down the line is revealed from its
   start, so the front is at p = 1 - offset and a marker of length m ending at
   the front has offset m - p: it runs from m to m - 1. Going up the line is
   revealed from its far end, the front is at p = -offset, and a marker
   starting at the front has offset -p: it runs from -1 to 0. */
const WickStretch: React.FC<{
  name: WickSegment;
  d: string;
  draw: 'hidden' | 'burning' | 'burnt';
  down: boolean;
  ms: number;
  ease: string;
  gradId: string;
  trail?: boolean;
}> = ({ name, d, draw, down, ms, ease, gradId, trail = true }) => {
  const burning = draw === 'burning';
  const move = burning ? `stroke-dashoffset ${ms}ms ${ease}` : 'none';
  const marker = (len: number): React.CSSProperties => ({
    strokeDasharray: `${len} 3`,
    strokeDashoffset: draw === 'hidden' ? (down ? len : -1) : down ? len - 1 : 0,
    opacity: burning ? 1 : 0,
    /* The marker fades once its stretch is burnt; it never fades in, so it is
       at full strength from the first frame of the run. */
    transition: burning ? move : draw === 'burnt' ? 'opacity .28s ease-out' : 'none',
  });
  return (
    <>
      {/* The groove: the unlit road, pressed into the page. A pale line one
          pixel down and right of a darker one reads as a shallow channel. */}
      <path d={d} fill="none" stroke="#ffffff" strokeWidth={3} strokeLinecap="round" transform="translate(1 1)" />
      <path d={d} fill="none" stroke="#c3ccd9" strokeWidth={3} strokeLinecap="round" />
      <path
        data-wick={name}
        data-wick-draw={draw}
        d={d}
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth={3}
        strokeLinecap="round"
        pathLength={1}
        style={{
          strokeDasharray: 1,
          strokeDashoffset: draw === 'hidden' ? (down ? 1 : -1) : 0,
          filter: 'drop-shadow(0 0 3px rgba(245,158,11,0.4))',
          /* Only the run towards 0 animates. Arming the wick at the end the
             flame will start from, and rewinding a slide that has been left,
             both happen instantly, or a return visit would draw backwards. */
          transition: move,
        }}
      />
      {trail && (
        <path
          d={d}
          fill="none"
          stroke="#fbbf24"
          strokeWidth={5}
          strokeLinecap="round"
          pathLength={1}
          style={{ ...marker(TRAIL_LEN), filter: 'drop-shadow(0 0 7px rgba(245,158,11,0.75))', strokeOpacity: 0.5 }}
        />
      )}
    </>
  );
};

interface Geom { w: number; h: number; gx: number; bx: number; by: number; br: number }

/* One run of the dot along a stretch of road. */
interface DropRun {
  key: string;      // changes once per run, so a re-render mid-run does not restart it
  d: string;        // the stretch it rides
  down: boolean;    // travelling from the path's start to its end
  ms: number;       // the same duration as the line it rides
  ease: string;     // and the same timing curve
  merge: number;    // after reaching the box's edge, how long it takes to melt in (0 when leaving)
}

/* ─── The drop ───
   A solid dot rides the front of the line as it draws, the way the lead dot
   rides a diverging path in motion graphics. When it reaches the numbered box
   it does not just stop: it melts into it. The dot and a socket the size of
   the box sit in one layer behind a "goo" filter, which blurs both and then
   cuts the blur back to a hard edge. Where the two shapes come close their
   blurs overlap and the cut leaves a neck of liquid between them, so the dot
   reaches out, joins and is swallowed. The badge then pops out of the spot
   where the dot vanished. Leaving, the same filter pinches the dot off the
   box before it rides away.

   The socket shows as a grey slot in the road while the box waits to be lit,
   and turns amber under the lit badge so a dot leaving it stays one liquid. */
const WickDrop: React.FC<{ id: string; g: Geom; run: DropRun | null; lit: boolean }> = ({ id, g, run, lit }) => {
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);
  const reachRef = useRef<SVGCircleElement>(null);
  const poolRef = useRef<SVGCircleElement>(null);
  /* The run and the geometry are read from here rather than from the effect's
     dependencies: the badge is re-measured as the slide settles, and a fresh
     measurement must move the dot, not send it back to the start. */
  const live = useRef({ run, g });
  useLayoutEffect(() => {
    live.current = { run, g };
  });
  const runKey = run?.key ?? '';
  const s = g.br * 2 - 4; // a touch inside the badge, so the lit badge covers it fully
  const full = s * 0.75;   // a pool this wide covers the whole socket, corners included

  useLayoutEffect(() => {
    const path = pathRef.current;
    const dot = dotRef.current;
    const glow = glowRef.current;
    const reach = reachRef.current;
    const pool = poolRef.current;
    if (!path || !dot || !glow || !reach || !pool) return;
    const circle = (el: SVGCircleElement, x: number, y: number, r: number) => {
      el.setAttribute('cx', x.toFixed(1));
      el.setAttribute('cy', y.toFixed(1));
      el.setAttribute('r', Math.max(0, r).toFixed(2));
    };
    const showDot = (x: number, y: number, r: number) => {
      circle(dot, x, y, r);
      circle(glow, x, y, r * 2.4);
      glow.style.opacity = r > 0.5 ? '0.55' : '0';
    };
    const first = live.current.run;
    const { g: g0 } = live.current;
    if (!first) {
      // No run: the socket is either full (lit) or empty, and the dot is gone.
      showDot(g0.bx, g0.by, 0);
      circle(reach, g0.bx, g0.by, 0);
      circle(pool, g0.bx, g0.by, lit ? full * 1.2 : 0);
      return;
    }
    const ease = cubicBezier(...parseCubicBezier(first.ease));
    const settle = (x: number) => 1 - Math.pow(1 - x, 3);
    const REACH = 34; // px: how close the dot comes before the box reaches out for it
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const { run: r, g: geo } = live.current;
      if (!r) return;
      let len = 0;
      try {
        len = path.getTotalLength();
      } catch {
        return;
      }
      if (!len) return;
      /* Share of the run, 0 at its start and 1 at its end. Arriving, the run
         ends at the badge's centre; leaving, it starts there. */
      const at = (share: number) => path.getPointAtLength((r.down ? share : 1 - share) * len);
      const arriving = r.merge > 0;
      const rim = (geo.br - 2) / len; // the share of the run inside the socket
      const edge = arriving ? Math.max(0, 1 - rim) : Math.min(1, rim); // where the road meets it
      const lip = at(edge);
      // Outward from the socket, through the point where the road meets it.
      const ox = lip.x - geo.bx;
      const oy = lip.y - geo.by;
      const ol = Math.hypot(ox, oy) || 1;
      const ux = ox / ol;
      const uy = oy / ol;
      /* The box's lip swells out towards the dot as it comes close, the way
         two drops lean into each other before they touch. q runs 0 to 1. */
      const lean = (q: number) => {
        const k = Math.max(0, Math.min(1, q));
        circle(reach, lip.x + ux * 8 * k, lip.y + uy * 8 * k, 7.5 * Math.sqrt(k));
      };
      const elapsed = now - t0;

      if (r.merge) {
        // Arriving: ride the road to the lip, then melt in and flood the box.
        if (elapsed < r.ms) {
          const share = Math.min(ease(elapsed / r.ms), edge);
          const p = at(share);
          showDot(p.x, p.y, DROP_R);
          lean(1 - Math.hypot(p.x - lip.x, p.y - lip.y) / REACH);
          circle(pool, lip.x, lip.y, 0);
          raf = requestAnimationFrame(frame);
          return;
        }
        const m = Math.min(1, (elapsed - r.ms) / r.merge);
        const e = settle(m);
        // The dot sinks in through the lip and is swallowed as it goes.
        const p = at(edge + (1 - edge) * Math.min(1, e * 1.6) * 0.5);
        showDot(p.x, p.y, DROP_R * (1 - e));
        lean(1 - e * 1.4);
        // Amber floods the box from the point where they joined.
        circle(pool, lip.x, lip.y, DROP_R + (full * 1.25 - DROP_R) * e);
        if (m < 1) raf = requestAnimationFrame(frame);
        return;
      }

      // Leaving: the box is full; the dot pulls out of it, a neck stretches
      // behind it and snaps, and it rides away.
      circle(pool, geo.bx, geo.by, full * 1.2);
      const x = Math.min(1, elapsed / r.ms);
      const p = at(ease(x));
      const d = Math.hypot(p.x - lip.x, p.y - lip.y);
      const outside = Math.hypot(p.x - geo.bx, p.y - geo.by) > geo.br;
      showDot(p.x, p.y, x < 1 ? DROP_R : 0);
      lean(outside ? 1 - d / (REACH * 0.8) : 1);
      if (x < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    frame(t0);
    return () => cancelAnimationFrame(raf);
    // runKey alone restarts a run; everything else is read live (see above).
  }, [runKey, lit, full]);

  const amber = '#f59e0b';
  const socket = '#ccd4df';
  return (
    <>
      <defs>
        <filter id={`${id}-goo`} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="blur" />
          {/* Keep the colour, push the alpha hard: anything over ~40% becomes
              solid, the rest vanishes. That hard cut is the liquid edge. */}
          <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
        <clipPath id={`${id}-socket`}>
          <rect x={g.bx - s / 2} y={g.by - s / 2} width={s} height={s} rx={13} />
        </clipPath>
        <radialGradient id={`${id}-drop`} cx="38%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor={amber} />
        </radialGradient>
      </defs>
      {/* The path the dot rides. Never painted; it is only measured. */}
      <path ref={pathRef} d={run?.d ?? ''} fill="none" stroke="none" />
      <circle ref={glowRef} r={0} fill={amber} style={{ opacity: 0, filter: 'blur(6px)' }} />
      <g data-wick-drop filter={`url(#${id}-goo)`}>
        <rect
          x={g.bx - s / 2}
          y={g.by - s / 2}
          width={s}
          height={s}
          rx={13}
          style={{ fill: lit ? amber : socket, transition: 'fill .3s ease-out' }}
        />
        {/* The box's lip, leaning out to meet the dot. */}
        <circle ref={reachRef} r={0} style={{ fill: lit ? amber : socket, transition: 'fill .3s ease-out' }} />
        {/* The amber that floods the box; it cannot spill past the box's edge. */}
        <circle ref={poolRef} r={0} fill={amber} clipPath={`url(#${id}-socket)`} />
        <circle ref={dotRef} r={0} fill={`url(#${id}-drop)`} />
      </g>
    </>
  );
};
interface WickSeq { stage: WickStage; burst: boolean; down: boolean; outDown: boolean }

/* The two stretches of road on one slide. `mx` is where the road crosses the
   slide's top and bottom edges, `cx` is the gutter it runs down, and the
   branch turns off at the badge's height into the badge's near edge. Both
   stretches run on under the badge to its centre, so no end ever shows. */
const wickPaths = (g: Geom, mx: number, cx: number): Record<WickSegment, string> => {
  const n = (v: number) => v.toFixed(1);
  const side = g.bx < cx ? -1 : 1;           // which side of the road the badge is on
  const ex = g.bx - side * g.br;             // the badge's near edge
  const r = Math.max(4, Math.min(Math.abs(ex - cx), 30, g.by / 2)); // radius of the turn
  const tx = cx + side * r;                  // where the turn ends, on the branch
  const bend = Math.min(JOIN_BEND, Math.max(0, g.by - r) / 2);
  const bendOut = Math.min(JOIN_BEND, Math.max(0, g.h - g.by - r) / 2);
  return {
    above:
      `M ${n(mx)} 0 C ${n(mx)} ${n(bend)}, ${n(cx)} ${n(bend)}, ${n(cx)} ${n(bend * 2)} ` +
      `L ${n(cx)} ${n(g.by - r)} Q ${n(cx)} ${n(g.by)}, ${n(tx)} ${n(g.by)} L ${n(g.bx)} ${n(g.by)}`,
    below:
      `M ${n(g.bx)} ${n(g.by)} L ${n(tx)} ${n(g.by)} Q ${n(cx)} ${n(g.by)}, ${n(cx)} ${n(g.by + r)} ` +
      `L ${n(cx)} ${n(g.h - bendOut * 2)} C ${n(cx)} ${n(g.h - bendOut)}, ${n(mx)} ${n(g.h - bendOut)}, ${n(mx)} ${n(g.h)}`,
  };
};

const PhaseSlide: React.FC<{ phase: Phase; index: number }> = ({ phase, index }) => {
  const deck = useDeck();
  const prefersReduced = useReducedMotion();
  const phone = useBelowWidth(1024);
  const wrapRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const [geom, setGeom] = useState<Geom | null>(null);
  const measureRef = useRef<(() => void) | null>(null);
  const [seq, setSeq] = useState<WickSeq>({ stage: 'idle', burst: false, down: true, outDown: true });

  const active = deck ? deck.index === PHASE_SLIDE_OFFSET + index : true;
  const near = deck ? Math.abs(deck.index - (PHASE_SLIDE_OFFSET + index)) <= 1 : true;
  /* The flame travels the way the reader is moving: down the deck it arrives
     from above, back up the deck it arrives from below. */
  const goingDown = deck ? deck.dir === 1 : true;
  const count = PHASES.length;
  /* Whether a road leads in from the slide just left. If it does, that slide
     is burning its way out first, and this one waits to pick the flame up. */
  const hasEntry = wickEntry(index, count, goingDown) !== null;
  const inMs = phone ? BURN_IN_PHONE_MS : BURN_IN_MS;

  /* Where the badge sits and where the gutter runs, in slide pixels.
     The gutter is measured from the two columns rather than assumed to be the
     slide's midpoint: the copy and media columns can be different widths, and
     the wick should run down the middle of the space between them. */
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const b = badgeRef.current;
      if (!b) return;
      const er = el.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      if (er.height === 0 || er.width === 0) return;
      const cols = Array.from(el.querySelectorAll('[data-phase-col]'))
        .map((c) => c.getBoundingClientRect())
        .sort((p, q) => p.left - q.left);
      const gutter =
        cols.length === 2 && cols[1].left > cols[0].right
          ? (cols[0].right + cols[1].left) / 2 - er.left
          : er.width / 2;
      setGeom({
        w: er.width,
        h: er.height,
        gx: gutter,
        bx: br.left + br.width / 2 - er.left,
        by: br.top + br.height / 2 - er.top,
        br: br.width / 2,
      });
    };
    measureRef.current = measure;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll('[data-phase-col]').forEach((c) => ro.observe(c));
    window.addEventListener('resize', measure);
    // Web fonts and images land after first paint and move the badge, and the
    // wick has to follow it, so re-measure once things have settled.
    const late = [window.setTimeout(measure, 200), window.setTimeout(measure, 900)];
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      late.forEach(clearTimeout);
    };
  }, []);

  /* Measure again each time the slide arrives. The copy column slides up
     26px into place the first time it is seen, and a transform moves the
     badge without resizing anything, so no observer sees it. Measured before
     that settles, the road would turn into the space under the number. */
  useEffect(() => {
    if (!active) return;
    const t = [60, 650, 1300].map((ms) => window.setTimeout(() => measureRef.current?.(), ms));
    return () => t.forEach(clearTimeout);
  }, [active]);

  /* Run the fuse whenever this slide becomes the current one, and burn it
     away when the slide is left. Timers rather than animation callbacks, so
     the sequence still completes if the browser throttles animations. */
  useEffect(() => {
    if (prefersReduced) return;
    const t: number[] = [];
    const at = (ms: number, next: (s: WickSeq) => WickSeq) =>
      t.push(window.setTimeout(() => setSeq(next), ms));
    const dir = goingDown; // the direction of the move that caused this
    if (active) {
      // Clear anything held over from the last visit before the fuse re-runs.
      at(0, (s) => ({ ...s, stage: 'idle', burst: false, down: dir }));
      // The flame comes in, once the slide being left has burnt out to the join.
      if (hasEntry) at(LEAVE_MS, (s) => ({ ...s, stage: 'in' }));
      /* The dot reaches the box's edge as the line does, melts in, and only
         then does the badge light. There the flame rests. */
      const lit = hasEntry ? LEAVE_MS + inMs + MERGE_MS : LIT_FIRST_MS;
      at(lit, (s) => ({ ...s, stage: 'lit', burst: true }));
      at(lit + BURST_MS, (s) => ({ ...s, burst: false }));
    } else {
      /* Leaving: the flame comes back out of the badge and burns away along
         the road towards the slide the reader is heading for. The line is
         held while the slide travels off-screen, then rewound so the fuse
         runs again on the way back. A slide that was never lit stays unlit. */
      at(0, (s) => (s.stage === 'idle' ? s : { ...s, stage: 'out', burst: false, outDown: dir }));
      at(950, (s) => ({ ...s, stage: 'idle', burst: false }));
    }
    return () => t.forEach(clearTimeout);
  }, [active, goingDown, hasEntry, inMs, prefersReduced]);

  /* The pop sends the colour ripple out from the centre of the box. The
     centre is read again every frame, so the ripple stays on the box while
     the slide is still gliding in (Phase 01 lights almost as it arrives). */
  useEffect(() => {
    if (prefersReduced || !active || seq.stage !== 'lit' || !seq.burst) return;
    rippleColour(() => {
      const b = badgeRef.current?.getBoundingClientRect();
      return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null;
    }, wrapRef.current);
  }, [active, seq.stage, seq.burst, prefersReduced]);

  /* Reduced motion: no flame. The badge is simply lit and the road up to it
     is simply drawn. */
  const stage: WickStage = prefersReduced ? 'lit' : seq.stage;
  const down = prefersReduced ? true : seq.down;
  const entry = wickEntry(index, count, down);
  const exit = stage === 'out' ? wickExit(index, count, seq.outDown) : null;
  const pop: 'hidden' | 'shown' = stage === 'idle' || stage === 'in' ? 'hidden' : 'shown';
  const burst = !prefersReduced && seq.burst;

  /* The stretch the dot is riding right now, if any: in along the entry
     while the flame arrives, out along the exit while the slide is left. */
  const runSeg: WickSegment | null = stage === 'in' ? entry : stage === 'out' ? exit : null;
  const dropRun = (g: Geom, mx: number, cx: number): DropRun | null => {
    if (!runSeg || prefersReduced) return null;
    const arriving = stage === 'in';
    const runDown = arriving ? down : runSeg === 'below';
    return {
      key: `${stage}-${runSeg}-${runDown ? 'd' : 'u'}`,
      d: wickPaths(g, mx, cx)[runSeg],
      down: runDown,
      ms: arriving ? inMs : LEAVE_MS,
      ease: arriving ? IN_EASE : OUT_EASE,
      merge: arriving ? MERGE_MS : 0,
    };
  };
  const boxLit = pop === 'shown';

  const gradId = `wick-flame-${index}`;
  const stretches = (g: Geom, mx: number, cx: number, id: string, trail: boolean) => {
    const paths = wickPaths(g, mx, cx);
    return (['above', 'below'] as const).map((name) => {
      // The road starts at 01 and ends at 05: nothing above the first, nothing below the last.
      if ((name === 'above' && index === 0) || (name === 'below' && index === count - 1)) return null;
      const arriving = name === entry;
      return (
        <WickStretch
          key={name}
          name={name}
          d={paths[name]}
          draw={wickDraw(name, entry, exit, stage)}
          /* Which end the flame starts from. A stretch that is not the way
             in can only ever be the way out, and its direction is fixed:
             out along `below` is downward, out along `above` is upward. It
             is armed at that end while it waits, so it never draws backwards. */
          down={arriving ? down : name === 'below'}
          ms={arriving ? inMs : LEAVE_MS}
          ease={arriving ? IN_EASE : OUT_EASE}
          gradId={id}
          trail={trail}
        />
      );
    });
  };
  const gradient = (id: string, h: number) => (
    <defs>
      {/* userSpaceOnUse: a bounding-box gradient paints nothing on a
          perfectly straight line, which has no width to measure. */}
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}>
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>
  );

  return (
    <div ref={wrapRef} className="relative h-full flex items-center px-4 sm:px-6 lg:px-8">
      {geom && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 hidden lg:block"
          width={geom.w}
          height={geom.h}
        >
          {gradient(gradId, geom.h)}
          {/* Desktop: in and out at the slide's middle, down the gutter between. */}
          {stretches(geom, geom.w / 2, geom.gx, gradId, true)}
          {!phone && <WickDrop id={gradId} g={geom} run={dropRun(geom, geom.w / 2, geom.gx)} lit={boxLit} />}
        </svg>
      )}
      {geom && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 lg:hidden"
          width={geom.w}
          height={geom.h}
        >
          {gradient(`${gradId}-m`, geom.h)}
          {/* Phones: the same road, hugging the left edge. */}
          {stretches(geom, MOBILE_WICK_X, MOBILE_WICK_X, `${gradId}-m`, false)}
          {phone && (
            <WickDrop id={`${gradId}-m`} g={geom} run={dropRun(geom, MOBILE_WICK_X, MOBILE_WICK_X)} lit={boxLit} />
          )}
        </svg>
      )}
      <div className="relative z-10 max-w-6xl mx-auto w-full deck-fit deck-dense">
        <PhaseSection phase={phase} index={index} deck badgeRef={badgeRef} pop={pop} burst={burst} near={near} />
      </div>
    </div>
  );
};

/* ─── The journey rail ───
   The five phases as one line that stays still while the slides travel past
   it. The amber part grows to the phase that is open, so the reader always
   sees where they are on the road and what comes next. It shows on the five
   phase slides only.
   xl and up: a vertical line in the left margin, with numbered stops the
   reader can press to jump to a phase (44px each). Below lg: five small dots
   across the top right, for orientation only, so no undersized tap targets.
   Between lg and xl the margin is too narrow, and the wick carries it alone. */
const JourneyRail: React.FC = () => {
  const deck = useDeck();
  const prefersReduced = useReducedMotion();
  if (!deck) return null;
  const step = deck.index - PHASE_SLIDE_OFFSET; // 0 to 4 on a phase slide
  const last = PHASES.length - 1;
  const onPhase = step >= 0 && step <= last;
  const fill = onPhase ? step / last : step < 0 ? 0 : 1;
  const grow = prefersReduced ? 'none' : 'transform .7s cubic-bezier(0.16, 1, 0.3, 1)';
  const fade = prefersReduced ? 'none' : 'opacity .3s ease-out';

  return (
    <>
      <nav
        aria-label="The five phases"
        aria-hidden={!onPhase}
        className="hidden xl:block absolute left-6 top-1/2 -translate-y-1/2 z-20"
        style={{ opacity: onPhase ? 1 : 0, pointerEvents: onPhase ? 'auto' : 'none', transition: fade }}
      >
        <ol className="relative flex flex-col items-center gap-6">
          {/* the groove, pressed into the page */}
          <span
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 top-[22px] bottom-[22px] w-[3px] rounded-full"
            style={{ background: '#d1d9e6', boxShadow: 'inset 1px 1px 2px #a3b1c6, inset -1px -1px 2px #ffffff' }}
          />
          {/* the lit line, drawn down to the open phase */}
          <span
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 top-[22px] bottom-[22px] w-[3px] rounded-full origin-top"
            style={{ background: 'linear-gradient(#f59e0b, #d97706)', transform: `scaleY(${fill})`, transition: grow }}
          />
          {PHASES.map((p, i) => {
            const reached = onPhase && i <= step;
            const current = i === step;
            return (
              <li key={p.number} className="relative">
                <motion.button
                  type="button"
                  tabIndex={onPhase ? 0 : -1}
                  onClick={() => deck.goTo(PHASE_SLIDE_OFFSET + i)}
                  aria-label={`Phase ${p.number}, ${p.chapter}`}
                  aria-current={current ? 'step' : undefined}
                  title={p.chapter}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.95 }}
                  transition={springBtn}
                  className="h-11 w-11 rounded-full flex items-center justify-center text-xs font-extrabold outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 focus-visible:ring-offset-[#e0e5ec]"
                  style={
                    reached
                      ? {
                          background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                          color: '#0f172a',
                          boxShadow: current
                            ? '4px 4px 10px rgba(217,119,6,0.4), -3px -3px 8px rgba(255,255,255,0.8)'
                            : '2px 2px 5px rgba(217,119,6,0.3), -2px -2px 5px rgba(255,255,255,0.7)',
                        }
                      : {
                          background: '#e0e5ec',
                          color: '#55657a',
                          boxShadow: '3px 3px 6px #a3b1c6, -3px -3px 6px #ffffff',
                        }
                  }
                >
                  {p.number}
                </motion.button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div
        aria-hidden="true"
        className="lg:hidden absolute top-3 right-4 z-20 w-[92px] h-3 pointer-events-none"
        style={{ opacity: onPhase ? 1 : 0, transition: fade }}
      >
        <span
          className="absolute left-[5px] right-[5px] top-1/2 -translate-y-1/2 h-[2px] rounded-full"
          style={{ background: '#c8d0dc' }}
        />
        <span
          className="absolute left-[5px] right-[5px] top-1/2 -translate-y-1/2 h-[2px] rounded-full origin-left"
          style={{ background: '#d97706', transform: `scaleX(${fill})`, transition: grow }}
        />
        {PHASES.map((p, i) => {
          const reached = onPhase && i <= step;
          return (
            <span
              key={p.number}
              className="absolute top-1/2 rounded-full"
              style={{
                left: `calc(5px + (100% - 10px) * ${i / last})`,
                width: 10,
                height: 10,
                transform: `translate(-50%, -50%) scale(${i === step ? 1 : 0.7})`,
                background: reached ? '#d97706' : '#e0e5ec',
                boxShadow: reached ? 'none' : 'inset 1px 1px 2px #a3b1c6, inset -1px -1px 2px #ffffff',
                transition: prefersReduced ? 'none' : 'background .3s ease-out, transform .3s ease-out',
              }}
            />
          );
        })}
      </div>
    </>
  );
};

/* ─── Hero ─── */
const JOURNEY_CTA =
  'inline-flex items-center justify-center gap-2 px-4 sm:px-7 py-3 sm:py-3.5 rounded-xl text-slate-900 font-bold text-sm whitespace-nowrap';
const JOURNEY_CTA_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
  boxShadow: '5px 5px 14px rgba(217,119,6,0.38), -2px -2px 8px rgba(255,255,255,0.6)',
};

const HeroSection: React.FC<{ deck?: boolean }> = ({ deck }) => {
  const prefersReduced = useReducedMotion();
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const heroImgY = useTransform(heroProgress, [0, 1], ['0%', '12%']);
  const deckApi = useDeck();

  /* The hero's one action. It opens WhatsApp straight away with the hero's
     own first message, so a tap here can be told apart from the header
     button in the inbox. The quiet link beside it is for the visitor who
     wants to look around before talking to anyone. */
  const heroCta = (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <motion.a
        href={heroWhatsAppLink()}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent('whatsapp_click', { service: 'general', source: 'home_hero' })}
        className={JOURNEY_CTA}
        style={JOURNEY_CTA_STYLE}
        whileHover={{ scale: 1.04, y: -2 }}
        whileTap={{ scale: 0.97 }}
        transition={springBtn}
      >
        <WhatsAppIcon className="h-4 w-4" />
        Tell us about your business
      </motion.a>
      {deck ? (
        <button
          type="button"
          onClick={() => deckApi?.goTo(1)}
          className="group inline-flex items-center min-h-[44px] text-sm text-amber-600 font-semibold"
        >
          <span className="border-b-2 border-amber-300/50 group-hover:border-amber-500">See how it works</span>
        </button>
      ) : (
        <a
          href="#phase-1"
          className="group inline-flex items-center min-h-[44px] text-sm text-amber-600 font-semibold"
        >
          <span className="border-b-2 border-amber-300/50 group-hover:border-amber-500">See how it works</span>
        </a>
      )}
    </div>
  );

  return (
    <section
      ref={heroRef}
      className={deck ? '' : 'px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20'}
    >
      <div className="max-w-6xl mx-auto w-full">
        <div className="flex flex-col lg:flex-row lg:items-center lg:gap-14">

          <div className={`flex-1 lg:max-w-[580px] lg:mb-0 ${deck ? 'mb-4' : 'mb-10'}`}>
            {/* No badge over the headline. A pill that announces the heading is
                one of the common marks of an AI-made page, and the headline
                already says what Preqal does (look release, Dec 2026). */}
            {/* The headline says what the visitor gets, in the words the title
                tag and the one non-brand search ("iso 9001") use. Preqal sets
                systems up; an accredited body certifies them, so the headline
                never says "certification". Served visible: a fade from nothing
                would hold the largest paint back until hydration. */}
            <motion.h1
              className={`text-[1.65rem] sm:text-4xl font-black text-slate-900 leading-[1.1] mb-3 lg:mb-4 ${deck ? 'lg:text-[2.6rem]' : 'lg:text-[3rem]'}`}
              initial={prefersReduced ? false : { y: 18 }} animate={{ y: 0 }}
              transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              ISO 9001 systems and <em style={{ color: '#b45309' }}>bank-ready business plans</em> for small businesses in Guyana.
            </motion.h1>

            {/* The story line stays, one step down from the headline. 20px bold on
                phones: the amber #b45309 only clears contrast as large text. */}
            <motion.p
              className={`text-xl sm:text-2xl font-bold text-slate-700 leading-snug ${deck ? 'mb-4 lg:mb-6' : 'mb-7'}`}
              initial={prefersReduced ? false : { y: 14 }} animate={{ y: 0 }}
              transition={{ duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              Every big brand started small.{' '}
              <span style={{ fontStyle: 'italic', color: '#b45309' }}>Yours is next.</span>
            </motion.p>

            {/* The action sits under the headline on every width, so a phone
                shows it on the first screen instead of below the picture. */}
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.3 }}
            >
              {heroCta}
            </motion.div>

          </div>

          {/* Hero image — a shallow banner on phones, the tall frame from lg up */}
          <motion.div
            className={`flex-shrink-0 w-full ${deck ? 'mt-4 lg:mt-0 lg:w-[460px]' : 'lg:w-[520px]'}`}
            initial={{ x: 30 }} animate={{ x: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <TiltCard className="hero-media mx-auto">
              <picture>
                <source
                  type="image/avif"
                  srcSet={`${import.meta.env.BASE_URL}images/hero-bg-640.avif 640w, ${import.meta.env.BASE_URL}images/hero-bg-1040.avif 1040w`}
                  sizes="(min-width: 1024px) 520px, calc(100vw - 48px)"
                />
                <source
                  type="image/webp"
                  srcSet={`${import.meta.env.BASE_URL}images/hero-bg-640.webp 640w, ${import.meta.env.BASE_URL}images/hero-bg-1040.webp 1040w`}
                  sizes="(min-width: 1024px) 520px, calc(100vw - 48px)"
                />
              <motion.img
                src={`${import.meta.env.BASE_URL}images/hero-bg-1040.webp`}
                alt="Business leader relaxed and confident at their desk"
                className="w-full h-full object-cover"
                style={deck || prefersReduced ? undefined : { objectPosition: 'center top', y: heroImgY, scale: 1.08 }}
                width="520"
                height="416"
                decoding="async"
                {...({ fetchpriority: 'high' } as Record<string, string>)}
              />
              </picture>
            </TiltCard>

            <motion.p
              className={`text-sm lg:text-base text-slate-600 leading-relaxed text-center ${deck ? 'mt-3' : 'mt-4'}`}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.35 }}
            >
              Picture your business winning a big contract.
            </motion.p>

          </motion.div>

        </div>
      </div>
    </section>
  );
};


/* ─── Proof band ─── */
const ProofSection: React.FC<{ deck?: boolean }> = ({ deck }) => (
  <div
    /* Deck: the band claims a fixed share of the slide and centres its copy,
       so the band + CTA always add up to exactly one screen. (A transform
       scale can't do this — it shrinks the paint, not the reserved height.) */
    className={`relative overflow-hidden ${deck ? 'py-3 sm:py-5 flex-shrink-0 flex items-center lg:py-0 lg:h-[40%]' : 'py-16 sm:py-20'}`}
    style={{ background: '#0f172a' }}
  >
    {/* Two decorative planes at different depths. In the deck they lag the
        slide by different amounts, so moving between slides reads as looking
        past the texture at the glow behind it rather than as one flat panel
        sliding. Outside the deck both render as plain static layers.

        OVERHANG, not inset-0: a layer that translates would otherwise pull
        its own edge into view and expose bare navy behind it. 400px each side
        covers the largest travel these depths can produce on a tall screen,
        and the band is overflow-hidden so the excess never shows. */}
    <DeckParallax
      depth={0.22}
      className="absolute left-0 right-0 pointer-events-none"
      style={{
        top: -400, bottom: -400,
        background: 'repeating-linear-gradient(45deg, transparent, transparent 40px, rgba(255,255,255,0.012) 40px, rgba(255,255,255,0.012) 80px)',
      }}
    >
      <span />
    </DeckParallax>
    <DeckParallax
      depth={0.40}
      className="absolute left-0 right-0 pointer-events-none"
      style={{
        top: -400, bottom: -400,
        background: 'radial-gradient(ellipse at 15% 50%, rgba(217,119,6,0.10) 0%, transparent 55%), radial-gradient(ellipse at 85% 30%, rgba(245,158,11,0.05) 0%, transparent 50%)',
      }}
    >
      <span />
    </DeckParallax>
    <div className={`max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full ${deck ? 'deck-fit' : ''}`}>
      <ScrollReveal yFrom={16}>
        {/* On a phone the claim and the numbers stand side by side, split by a
            hairline rule, with the numbers stacked — the band reads as one
            statement rather than a paragraph with a footnote under it. From md
            up the original arrangement is untouched. */}
        <div className="flex flex-row items-center gap-5 md:items-end md:gap-20">
          <DeckAssemble seed={0} spread={640} className="flex-1 min-w-0">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-snug mb-3 lg:mb-5">
              The businesses that made it<br />
              <em style={{ color: '#f59e0b' }}>didn't get lucky.</em>
            </h2>
            <p className="text-white/55 text-sm lg:text-base leading-relaxed max-w-[480px]">
              Each one set up international standards.
            </p>
          </DeckAssemble>
          <div className="flex flex-col gap-3 border-l border-white/15 pl-5 flex-shrink-0 md:flex-row md:gap-8 lg:gap-12 md:border-0 md:pl-0">
            <DeckAssemble seed={1} spread={640} className="text-center">
              {/* Two facts about how the work runs, not results. The old 98%
                  pass rate had no source, so it came off the site (Release 2a). */}
              <div className="text-[2.8rem] lg:text-[4.5rem] font-bold text-amber-400 leading-none">5</div>
              <div className="text-base md:text-lg text-white/60 font-medium mt-1 md:mt-2 leading-snug">days to see<br />your gaps</div>
            </DeckAssemble>
            <DeckAssemble seed={2} spread={640} className="text-center">
              <div className="text-[2.8rem] lg:text-[4.5rem] font-bold text-amber-400 leading-none">9</div>
              <div className="text-base md:text-lg text-white/60 font-medium mt-1 md:mt-2 leading-snug">months to build<br />your system</div>
            </DeckAssemble>
          </div>
        </div>
      </ScrollReveal>
    </div>
  </div>
);

/* ─── Final CTA ─── */
const CTASection: React.FC<{ deck?: boolean; openWhatsApp: (source?: unknown) => void }> = ({ deck, openWhatsApp }) => (
  <section className={`px-4 sm:px-6 lg:px-8 ${deck ? 'flex-1 min-h-0 flex flex-col justify-center py-[clamp(0.5rem,2vh,1.5rem)]' : 'py-16 pb-24'}`}>
    <div className={`max-w-4xl mx-auto w-full ${deck ? 'deck-fit' : ''}`}>
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-3xl overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 60%, #b45309 100%)',
          boxShadow: '10px 10px 28px rgba(180,83,9,0.3), -6px -6px 20px rgba(255,200,80,0.18)',
        }}
      >
        <div className={`text-center ${deck ? 'p-4 sm:p-8 md:p-10' : 'p-8 md:p-14'}`}>
          <motion.h2
            className={`text-3xl md:text-4xl font-bold text-slate-900 leading-tight ${deck ? 'mb-5 lg:mb-8' : 'mb-10'}`}
            initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.25 }}
          >
            One message starts everything.
          </motion.h2>
          <motion.div
            className="flex flex-col sm:flex-row gap-4 justify-center items-center"
            initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.45 }}
          >
            <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }} transition={springBtn}>
              <button
                type="button"
                onClick={() => openWhatsApp('home_cta_band')}
                className="inline-flex items-center justify-center px-8 py-3 lg:py-4 rounded-xl font-bold text-amber-700 text-base w-full sm:w-auto"
                style={{ background: 'rgba(255,255,255,0.95)', boxShadow: '4px 4px 14px rgba(0,0,0,0.12), -2px -2px 8px rgba(255,255,255,0.15)' }}
              >
                <WhatsAppIcon className="mr-2 h-5 w-5 text-[#25D366]" /> Message Dr. Gravesande
              </button>
            </motion.div>
            <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }} transition={springBtn}>
              <Link
                to={href('/resources')}
                className="inline-flex items-center justify-center px-8 py-3 lg:py-4 rounded-xl font-semibold text-slate-900 text-base w-full sm:w-auto"
                style={{ background: 'rgba(255,255,255,0.42)', border: '1px solid rgba(255,255,255,0.5)' }}
              >
                <Download className="mr-2 h-5 w-5" />
                Free Templates
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </motion.div>

      {/* Disambiguation */}
      <p className={`text-xs text-slate-400 text-center ${deck ? 'mt-3 lg:mt-6' : 'mt-10'}`}>
        Preqal is a brand name and not the word "prequel".
      </p>
    </div>
  </section>
);

/* Every move onto a phase slide starts grey; the slide's badge brings the
   colour back with its ripple. The hero, proof and contact slides have no
   box to ripple from, so arriving on one of them simply brings the colour
   back. */
const ColourDirector: React.FC = () => {
  const deck = useDeck();
  const index = deck?.index ?? 0;
  useEffect(() => {
    const phase = index >= PHASE_SLIDE_OFFSET && index < PHASE_SLIDE_OFFSET + PHASES.length;
    if (phase) greyPage();
    else colourPage();
  }, [index]);
  return <ColourRipple />;
};

const Home: React.FC = () => {
  const { openWhatsApp } = useWhatsApp();
  const slides: DeckSlide[] = [
    {
      label: 'Welcome',
        node: (
          <div className="h-full flex items-center px-4 sm:px-6 lg:px-8">
            <div className="deck-fit max-w-6xl mx-auto">
              <DeckAssemble seed={31} spread={560} className="w-full">
                <HeroSection deck />
              </DeckAssemble>
            </div>
          </div>
        ),
      },
      ...PHASES.map((phase, i) => ({
        label: `Phase ${phase.number} · ${phase.chapter}`,
        node: <PhaseSlide phase={phase} index={i} />,
      })),
    {
      label: 'Proof & next step',
        node: (
          <div className="h-full flex flex-col">
            <ProofSection deck />
            <CTASection deck openWhatsApp={openWhatsApp} />
          </div>
        ),
      },
    {
      label: 'Contact & info',
        node: (
          <div className="h-full flex items-center overflow-hidden">
            <div className="deck-fit">
              <DeckAssemble seed={4} spread={520} from="bottom" className="w-full">
                <Footer compact />
              </DeckAssemble>
            </div>
          </div>
        ),
      },
    ];

  return (
    <>
      <SEO pageKey="home" extraSchemas={[getProfessionalServiceSchema()]} />
      <SlideDeck
        slides={slides}
        overlay={
          <>
            <JourneyRail />
            <ColourDirector />
          </>
        }
      />
    </>
  );
};

export default Home;

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Play, Info, ThumbsUp, MessageCircle, Share2, X, ChevronLeft, ChevronRight, Facebook } from 'lucide-react';
import SEO from '../components/SEO';
import { WhatsAppIcon, WHATSAPP_NUMBER } from '../components/WhatsAppContact';
import {
  ACE_EPISODES,
  ACE_FACEBOOK_PAGE,
  AceEpisode,
  aceEmbedSrc,
  aceNewestFirst,
  aceShareUrl,
} from '../data/acePodcast';

/* ACE Podcast — a streaming-style page for Dr. Gravesande's show.
   The videos live on Facebook. This page plays them through Facebook's own
   embedded player, so a play here counts as a view on the post, and the
   Like, Comment and Share buttons open that post on Facebook so the
   reaction lands where the audience is. Dark ground and ACE orange on
   purpose: the show has its own look, set by its Facebook page. */

const ORANGE = '#F57A0C';
const ORANGE_LIGHT = '#FF9A3D';
const GROUND = '#07090A';
const PANEL = '#121716';

const spring = { type: 'spring' as const, stiffness: 340, damping: 22 };

const TOPIC_MESSAGE = encodeURIComponent('Hi Dr. Gravesande, I have a topic for the ACE Podcast: ');
const topicLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${TOPIC_MESSAGE}`;

const formatDate = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

/* ── Small parts ─────────────────────────────────────────────────────────── */

/** The ACE mark on a transparent ground. `size` is its height in pixels. */
const AceMark: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <img
    src="/ace/ace-mark.webp"
    alt="ACE Podcast logo"
    width={Math.round(size * 0.654)}
    height={size}
    className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
    style={{ height: size, width: 'auto' }}
  />
);

const Pill: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span
    className="inline-block rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
    style={{ background: ORANGE, color: '#0F172A' }}
  >
    {children}
  </span>
);

const isNew = (ep: AceEpisode, newest: AceEpisode) => ep.slug === newest.slug;

/* ── Rows ────────────────────────────────────────────────────────────────── */

const Row: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => {
  const track = useRef<HTMLDivElement>(null);
  const slide = (dir: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  return (
    <section id={id} className="group/row relative mt-10 hover:z-20 md:mt-12" aria-label={title}>
      <h2 className="mb-3 px-[4vw] text-lg font-bold text-white md:text-xl">{title}</h2>
      <button
        type="button"
        aria-label={`Scroll ${title} left`}
        onClick={() => slide(-1)}
        className="absolute left-0 top-12 z-30 hidden h-[calc(100%-3rem)] w-[4vw] min-w-9 items-center justify-center bg-black/50 text-white opacity-0 group-hover/row:opacity-100 md:flex"
      >
        <ChevronLeft className="h-8 w-8" />
      </button>
      <div
        ref={track}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-[4vw] [scrollbar-width:none] md:-mb-40 md:-mt-8 md:pb-40 md:pt-8 [&::-webkit-scrollbar]:hidden"
        style={{ scrollPaddingLeft: '4vw' }}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={`Scroll ${title} right`}
        onClick={() => slide(1)}
        className="absolute right-0 top-12 z-30 hidden h-[calc(100%-3rem)] w-[4vw] min-w-9 items-center justify-center bg-black/50 text-white opacity-0 group-hover/row:opacity-100 md:flex"
      >
        <ChevronRight className="h-8 w-8" />
      </button>
    </section>
  );
};

/** A landscape card that grows into a small panel on hover, Netflix style. */
const EpisodeCard: React.FC<{ ep: AceEpisode; fresh: boolean; onOpen: (ep: AceEpisode, play?: boolean) => void }> = ({
  ep,
  fresh,
  onOpen,
}) => {
  const [hover, setHover] = useState(false);
  return (
    <motion.div
      className="relative w-[70vw] shrink-0 snap-start sm:w-[42vw] md:w-[24vw] lg:w-[20vw]"
      onHoverStart={() => setHover(true)}
      onHoverEnd={() => setHover(false)}
      animate={{ scale: hover ? 1.22 : 1, zIndex: hover ? 10 : 1 }}
      transition={{ ...spring, delay: hover ? 0.25 : 0 }}
      style={{ transformOrigin: 'center top' }}
    >
      <button
        type="button"
        onClick={() => onOpen(ep)}
        className="relative block aspect-video w-full overflow-hidden rounded-md text-left"
        aria-label={`${ep.label}, ${ep.title}. Open details`}
      >
        <img src={ep.wide} alt="" width={960} height={540} loading="lazy" className="h-full w-full object-cover" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        <span className="absolute left-2 top-2 flex items-center gap-1.5">
          <AceMark size={22} />
          {fresh && <Pill>New</Pill>}
        </span>
        <span className="absolute bottom-2 left-3 right-3">
          <span className="block text-[11px] font-semibold uppercase tracking-wider" style={{ color: ORANGE_LIGHT }}>
            {ep.label}
          </span>
          <span className="block text-base font-bold leading-tight text-white">{ep.title}</span>
        </span>
        <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] text-white">{ep.duration}</span>
      </button>
      <AnimatePresence>
        {hover && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, delay: 0.25 }}
            className="absolute left-0 right-0 top-full hidden rounded-b-md p-3 shadow-2xl md:block"
            style={{ background: PANEL }}
          >
            <div className="mb-2 flex gap-3 [--tap:44px]">
              <motion.button
                type="button"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                transition={spring}
                onClick={() => onOpen(ep, true)}
                aria-label={`Play ${ep.title}`}
                className="tap grid h-8 w-8 place-items-center rounded-full bg-white text-black"
              >
                <Play className="h-4 w-4 fill-current" />
              </motion.button>
              <motion.a
                href={ep.facebookUrl}
                {...external}
                whileHover={{ scale: 1.1 }}
                transition={spring}
                aria-label={`Like ${ep.title} on Facebook`}
                className="tap grid h-8 w-8 place-items-center rounded-full border border-white/40 text-white"
              >
                <ThumbsUp className="h-4 w-4" />
              </motion.a>
              <motion.a
                href={ep.facebookUrl}
                {...external}
                whileHover={{ scale: 1.1 }}
                transition={spring}
                aria-label={`Comment on ${ep.title} on Facebook`}
                className="tap grid h-8 w-8 place-items-center rounded-full border border-white/40 text-white"
              >
                <MessageCircle className="h-4 w-4" />
              </motion.a>
              <motion.a
                href={aceShareUrl(ep)}
                {...external}
                whileHover={{ scale: 1.1 }}
                transition={spring}
                aria-label={`Share ${ep.title} on Facebook`}
                className="tap grid h-8 w-8 place-items-center rounded-full border border-white/40 text-white"
              >
                <Share2 className="h-4 w-4" />
              </motion.a>
              <motion.button
                type="button"
                whileHover={{ scale: 1.1 }}
                transition={spring}
                onClick={() => onOpen(ep)}
                aria-label={`More about ${ep.title}`}
                className="tap ml-auto grid h-8 w-8 place-items-center rounded-full border border-white/40 text-white"
              >
                <Info className="h-4 w-4" />
              </motion.button>
            </div>
            <p className="text-[11px] text-white/70">
              <span className="font-semibold" style={{ color: ORANGE_LIGHT }}>{ep.topic}</span> · {ep.minutes} min · {formatDate(ep.posted)}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

/** Tall poster with a big outlined number, for watching in order. */
const OrderCard: React.FC<{ ep: AceEpisode; position: number; onOpen: (ep: AceEpisode) => void }> = ({ ep, position, onOpen }) => (
  <motion.button
    type="button"
    onClick={() => onOpen(ep)}
    whileHover={{ scale: 1.04 }}
    transition={spring}
    className="flex w-[48vw] shrink-0 snap-start items-end text-left sm:w-[30vw] md:w-[19vw] lg:w-[16vw]"
    aria-label={`${position}. ${ep.label}, ${ep.title}`}
  >
    <span
      aria-hidden="true"
      className="-mr-3 flex-1 select-none text-right text-[28vw] font-black leading-[0.78] tracking-tighter sm:text-[17vw] md:text-[10vw]"
      style={{ color: GROUND, WebkitTextStroke: '3px rgba(255,255,255,0.45)' }}
    >
      {position}
    </span>
    <span className="relative block aspect-[2/3] w-[66%] flex-none overflow-hidden rounded-md">
      <img src={ep.tall} alt="" width={400} height={600} loading="lazy" className="h-full w-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
      <span className="absolute left-2 top-2"><AceMark size={20} /></span>
      <span className="absolute bottom-2 left-2 right-2">
        <span className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: ORANGE_LIGHT }}>{ep.label}</span>
        <span className="block text-sm font-bold leading-tight text-white">{ep.title}</span>
      </span>
    </span>
  </motion.button>
);

/* ── Episode details (the pop-up) ────────────────────────────────────────── */

const EpisodeSheet: React.FC<{
  ep: AceEpisode;
  onClose: () => void;
  onOpen: (ep: AceEpisode, play?: boolean) => void;
}> = ({ ep, onClose, onOpen }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const frameBox = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = frameBox.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      setFrame((prev) => (prev && Math.abs(prev.w - w) < 8 && Math.abs(prev.h - h) < 8 ? prev : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const others = ACE_EPISODES.filter((x) => x.slug !== ep.slug);

  return (
    <motion.div
      className="fixed inset-0 z-[200] overflow-y-auto bg-black/80 font-sans text-white md:px-4 md:py-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ace-sheet-title"
    >
      <motion.div
        className="relative mx-auto min-h-full max-w-5xl overflow-hidden pt-14 md:min-h-0 md:rounded-xl md:pt-0"
        style={{ background: PANEL }}
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={spring}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/70 text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid md:grid-cols-[minmax(0,360px)_1fr]">
          {/* Facebook's player. Vertical, because ACE is filmed for phones. */}
          <div className="bg-black md:self-start md:bg-transparent md:p-6 md:pr-0">
            <div ref={frameBox} className="relative mx-auto aspect-[9/16] w-full overflow-hidden md:h-[min(78vh,600px)] md:w-auto md:rounded-lg">
              {ep.embeddable === false ? (
                /* Facebook will not play this one off Facebook, so the
                   poster becomes a door to the post itself. */
                <a href={ep.facebookUrl} {...external} className="group absolute inset-0 block" aria-label={`Watch ${ep.title} on Facebook`}>
                  <img src={ep.tall} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-0 bg-black/45" />
                  <span className="absolute inset-x-6 top-1/2 flex -translate-y-1/2 flex-col items-center gap-3 text-center">
                    <motion.span
                      whileHover={{ scale: 1.08 }}
                      transition={spring}
                      className="grid h-20 w-20 place-items-center rounded-full"
                      style={{ background: ORANGE, color: '#0F172A' }}
                    >
                      <Play className="ml-1 h-9 w-9 fill-current" />
                    </motion.span>
                    <span className="text-lg font-bold text-white">Watch on Facebook</span>
                    <span className="text-sm text-white/80">This episode plays on our Facebook page. Your view counts there.</span>
                  </span>
                </a>
              ) : (
                <>
                  <img src={ep.tall} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
                  {frame && (
                  <iframe
                    key={`${ep.slug}-${frame.w}`}
                    title={`${ep.title}, ACE Podcast on Facebook`}
                    src={aceEmbedSrc(ep, frame.w, frame.h)}
                    width={frame.w}
                    height={frame.h}
                    className="absolute inset-0 h-full w-full"
                    style={{ border: 0 }}
                    scrolling="no"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                  />
                  )}
                </>
              )}
            </div>
            {ep.embeddable !== false && (
              <p className="px-4 py-2 text-center text-xs text-white/55 md:px-0">
                Video not loading?{' '}
                <a href={ep.facebookUrl} {...external} className="font-semibold underline underline-offset-2" style={{ color: ORANGE_LIGHT }}>
                  Watch it on Facebook
                </a>
              </p>
            )}
          </div>

          <div className="p-5 md:p-8">
            <div className="mb-3 flex items-center gap-2">
              <AceMark size={32} />
              <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: ORANGE_LIGHT }}>
                ACE Podcast · {ep.label}
              </span>
            </div>
            <h2 id="ace-sheet-title" className="text-2xl font-bold leading-tight text-white md:text-3xl">{ep.title}</h2>
            <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-white/60">
              <span>{formatDate(ep.posted)}</span>
              <span>{ep.duration}</span>
              <span style={{ color: ORANGE_LIGHT }}>{ep.topic}</span>
            </p>
            <p className="mt-4 text-base leading-relaxed text-white/85">{ep.summary}</p>

            <div className="mt-6 grid grid-cols-3 gap-2">
              <motion.a
                href={ep.facebookUrl}
                {...external}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={spring}
                className="flex flex-col items-center gap-1 rounded-lg px-2 py-3 text-sm font-bold"
                style={{ background: ORANGE, color: '#0F172A' }}
              >
                <ThumbsUp className="h-5 w-5" />Like
              </motion.a>
              <motion.a
                href={ep.facebookUrl}
                {...external}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={spring}
                className="flex flex-col items-center gap-1 rounded-lg bg-white/10 px-2 py-3 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-5 w-5" />Comment
              </motion.a>
              <motion.a
                href={aceShareUrl(ep)}
                {...external}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={spring}
                className="flex flex-col items-center gap-1 rounded-lg bg-white/10 px-2 py-3 text-sm font-semibold text-white"
              >
                <Share2 className="h-5 w-5" />Share
              </motion.a>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-white/55">
              {ep.embeddable === false
                ? 'This episode opens on the ACE Podcast Facebook page. Like, Comment and Share open it there too, where the conversation is happening.'
                : 'The video plays through Facebook, so watching here counts as a view on the ACE Podcast page. Like, Comment and Share open this episode on Facebook, where the conversation is happening.'}
            </p>

            <h3 className="mb-2 mt-8 text-lg font-bold text-white">More episodes</h3>
            <ul className="divide-y divide-white/10">
              {others.map((o) => (
                <li key={o.slug}>
                  <button
                    type="button"
                    onClick={() => onOpen(o, true)}
                    className="flex w-full items-center gap-3 rounded-md py-3 text-left hover:bg-white/5"
                  >
                    <img src={o.wide} alt="" width={128} height={72} loading="lazy" className="h-[72px] w-32 shrink-0 rounded object-cover" />
                    <span className="min-w-0">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider" style={{ color: ORANGE_LIGHT }}>
                        {o.label} · {o.duration}
                      </span>
                      <span className="block font-semibold text-white">{o.title}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* ── Page ────────────────────────────────────────────────────────────────── */

const AcePodcast: React.FC = () => {
  const newestFirst = useMemo(() => aceNewestFirst(), []);
  const latest = newestFirst[0];
  const [solidBar, setSolidBar] = useState(false);

  /* Which episode is open lives in this page's own state, mirrored to the
     address bar so every episode has a link. It cannot be read through the
     router: AnimatedRoutes hands its pages a held copy of the location that
     only moves when the path changes, so a change to ?ep= alone never
     reached this page, and clicking an episode did nothing. */
  const readSlug = () => new URLSearchParams(window.location.search).get('ep');
  const [openSlug, setOpenSlug] = useState<string | null>(readSlug);
  const open = ACE_EPISODES.find((e) => e.slug === openSlug) ?? null;

  useEffect(() => {
    const onPop = () => setOpenSlug(readSlug());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /* `play` is kept for the callers' intent; the player itself starts on the
     viewer's tap so the sound comes on (see aceEmbedSrc). */
  const openEpisode = useCallback((ep: AceEpisode, _play = false) => {
    setOpenSlug(ep.slug);
    const url = `${window.location.pathname}?ep=${ep.slug}`;
    if (readSlug()) window.history.replaceState(window.history.state, '', url);
    else window.history.pushState(window.history.state, '', url);
  }, []);
  const closeEpisode = useCallback(() => {
    setOpenSlug(null);
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  /* The site's top and bottom bars are hidden on this page, so the space the
     shell reserves for them goes too. Restored on the way out. */
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--chrome-top', '0px');
    root.setProperty('--chrome-bottom', '0px');
    return () => {
      root.removeProperty('--chrome-top');
      root.removeProperty('--chrome-bottom');
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setSolidBar(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const topics: { ep: AceEpisode; tint: string }[] = [
    { ep: ACE_EPISODES[1], tint: 'rgba(180,83,9,0.55)' },
    { ep: ACE_EPISODES[3], tint: 'rgba(22,101,52,0.55)' },
    { ep: ACE_EPISODES[2], tint: 'rgba(30,58,138,0.55)' },
    { ep: ACE_EPISODES[0], tint: 'rgba(15,23,42,0.55)' },
  ];

  const heroInfo = (
    <div className="max-w-xl">
      <div className="mb-2 flex items-center gap-2 text-sm font-bold">
        <Pill>New</Pill>
        <span>{latest.label} is out</span>
      </div>
      <h1 className="text-3xl font-black leading-tight md:text-4xl">{latest.title}</h1>
      <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-white/65">
        <span>{formatDate(latest.posted)}</span>
        <span>{latest.duration}</span>
        <span style={{ color: ORANGE_LIGHT }}>{latest.topic}</span>
      </p>
      <p className="mt-3 text-base leading-relaxed text-white/85 md:text-lg">{latest.summary}</p>
      <div className="mt-5 flex gap-3">
        <motion.button
          type="button"
          onClick={() => openEpisode(latest, true)}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.97 }}
          transition={spring}
          className="flex flex-1 items-center justify-center gap-2 rounded-md bg-white px-6 py-3 text-base font-bold text-black md:pl-4 md:flex-none"
        >
          <Play className="h-5 w-5 fill-current" />Play
        </motion.button>
        <motion.button
          type="button"
          onClick={() => openEpisode(latest)}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.97 }}
          transition={spring}
          className="flex flex-1 items-center justify-center gap-2 rounded-md bg-white/20 px-6 py-3 text-base font-bold text-white md:pl-4 backdrop-blur md:flex-none"
        >
          <Info className="h-5 w-5" />More info
        </motion.button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen pb-6 text-white" style={{ background: GROUND }}>
      <SEO pageKey="ace" />

      {/* Top bar. Portalled to <body>: the route wrapper animates with a
          transform, and a fixed element inside a transform stops being fixed. */}
      {createPortal(<header
        className="fixed inset-x-0 top-0 z-[100] flex h-16 items-center gap-6 px-[4vw] font-sans text-white"
        style={{
          background: solidBar ? 'rgba(7,9,10,0.96)' : 'linear-gradient(180deg, rgba(0,0,0,0.75), rgba(0,0,0,0))',
          transition: 'background 0.3s',
        }}
      >
        <a href="#top" className="flex items-center gap-2.5" aria-label="ACE Podcast, back to top">
          <AceMark size={42} />
          <span className="text-base font-bold tracking-wide">ACE Podcast</span>
        </a>
        <nav className="ml-6 hidden gap-5 text-sm text-white/75 lg:flex" aria-label="ACE sections">
          <a href="#new" className="tap hover:text-white">New episodes</a>
          <a href="#start" className="tap hover:text-white">Watch in order</a>
          <a href="#topics" className="tap hover:text-white">Topics</a>
        </nav>
        <div className="ml-auto flex items-center gap-2 [--tap:44px]">
          <motion.a
            href={ACE_FACEBOOK_PAGE}
            {...external}
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={spring}
            className="tap flex items-center gap-2 rounded-md px-3 sm:pl-2.5 sm:pr-4 py-2 text-sm font-bold"
            style={{ background: ORANGE, color: '#0F172A' }}
          >
            <Facebook className="h-4 w-4" />
            <span className="hidden sm:inline">Follow ACE</span>
          </motion.a>
          <motion.a
            href={topicLink}
            {...external}
            whileHover={{ scale: 1.06 }}
            transition={spring}
            aria-label="Message Preqal on WhatsApp"
            className="tap grid h-9 w-9 place-items-center rounded-md bg-white/10"
          >
            <WhatsAppIcon className="h-5 w-5" />
          </motion.a>
        </div>
      </header>, document.body)}

      {/* Banner: the host's photo (mirrored so he faces the words) with the
          show's line and the newest episode. Desktop puts them side by side,
          phones stack them. */}
      <section id="top" className="relative">
        <div className="relative hidden min-h-[640px] md:grid md:h-[92vh] md:max-h-[900px] md:grid-cols-[minmax(0,1fr)_minmax(0,50%)]">
          <div className="relative z-10 flex flex-col justify-center pb-10 pl-[4vw] pr-8 pt-24">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: ORANGE_LIGHT }}>
              The ACE Podcast · with Dr. Stefan Gravesande
            </p>
            <p className="mt-3 text-5xl font-black uppercase leading-[0.95] tracking-tight lg:text-6xl xl:text-7xl">
              Plain talk on Guyana&rsquo;s <span style={{ color: ORANGE }}>big questions.</span>
            </p>
            <p className="mt-4 text-lg font-semibold text-white/85">Oil money, food prices, small business.</p>
            <div className="mt-10">
            {heroInfo}
            </div>
          </div>
          <div className="relative">
            <img
              src="/ace/ace-host-2.webp"
              alt="Dr. Stefan Gravesande, host of the ACE Podcast"
              width={1148}
              height={1371}
              className="absolute inset-0 h-full w-full object-cover object-[40%_30%]"
            />
            <div
              className="absolute inset-0"
              style={{ background: `linear-gradient(90deg, ${GROUND} 0%, rgba(7,9,10,0) 24%), linear-gradient(0deg, ${GROUND} 0%, rgba(7,9,10,0) 22%), linear-gradient(180deg, rgba(0,0,0,0.5), rgba(0,0,0,0) 16%)` }}
            />
          </div>
        </div>

        <div className="md:hidden">
          <div className="relative">
            <img src="/ace/ace-host-phone-2.webp" alt="Dr. Stefan Gravesande, host of the ACE Podcast" width={614} height={921} className="block aspect-[2/3] w-full object-cover object-top" />
            <div className="absolute inset-0" style={{ background: `linear-gradient(0deg, ${GROUND} 4%, rgba(7,9,10,0.65) 28%, rgba(7,9,10,0) 48%), linear-gradient(180deg, rgba(0,0,0,0.55), rgba(0,0,0,0) 18%)` }} />
            <div className="absolute inset-x-[4vw] bottom-6">
              <p className="text-[34px] font-black uppercase leading-[0.95] tracking-tight">
                Plain talk on Guyana&rsquo;s <span style={{ color: ORANGE }}>big questions.</span>
              </p>
              <p className="mt-2 text-sm font-semibold text-white/85">Oil money, food prices, small business.</p>
            </div>
          </div>
          <div className="relative z-10 px-[4vw]">
            {heroInfo}
          </div>
        </div>
      </section>

      {/* Topic tiles */}
      <section id="topics" aria-label="Topics" className="mt-10 grid grid-cols-2 gap-3 px-[4vw] md:mt-12 md:grid-cols-4 md:gap-4">
        {topics.map(({ ep, tint }) => (
          <motion.button
            key={ep.slug}
            type="button"
            onClick={() => openEpisode(ep)}
            whileHover={{ scale: 1.05, boxShadow: `0 0 0 2px ${ORANGE}, 0 18px 40px -12px rgba(0,0,0,0.9), 0 0 28px rgba(245,122,12,0.35)` }}
            transition={spring}
            className="relative aspect-[16/8] overflow-hidden rounded-xl text-center"
            style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.15), 0 18px 30px -12px rgba(0,0,0,0.8)' }}
          >
            <img src={ep.wide} alt="" width={960} height={540} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${tint}, rgba(0,0,0,0.75))` }} />
            <span className="relative flex h-full flex-col items-center justify-center px-2">
              <span className="text-sm font-black uppercase tracking-wide md:text-xl">{ep.topic}</span>
              <span className="mt-0.5 text-[11px] text-white/80 md:text-xs">{ep.label}</span>
            </span>
          </motion.button>
        ))}
      </section>

      <Row id="new" title="New episodes">
        {newestFirst.map((ep) => (
          <EpisodeCard key={ep.slug} ep={ep} fresh={isNew(ep, latest)} onOpen={openEpisode} />
        ))}
      </Row>

      <Row id="start" title="Watch from the start">
        {ACE_EPISODES.map((ep, i) => (
          <OrderCard key={ep.slug} ep={ep} position={i + 1} onOpen={(e) => openEpisode(e)} />
        ))}
      </Row>

      {/* How it works */}
      <section className="mx-[4vw] mt-14 rounded-2xl border border-white/10 p-6 md:p-10" style={{ background: PANEL }} aria-label="How watching here works">
        <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: ORANGE_LIGHT }}>How it works</p>
        <h2 className="mt-1 text-2xl font-bold md:text-3xl">Watch here, talk on Facebook</h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {[
            ['Press play', 'Every episode plays on this page through Facebook’s own player, so each view counts for the show.'],
            ['Join the talk', 'Like and Comment open the episode on Facebook, so your reaction lands on the post itself.'],
            ['Pass it on', 'Share sends the episode to your Facebook friends. Someone you know may need to hear it.'],
          ].map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-lg font-black" style={{ background: ORANGE, color: '#0F172A' }}>
                {i + 1}
              </span>
              <span>
                <span className="block font-bold">{title}</span>
                <span className="block text-sm leading-relaxed text-white/70">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Follow band */}
      <section className="mx-[4vw] mt-10 overflow-hidden rounded-2xl text-center" aria-label="Follow ACE">
        <div className="px-6 py-10 md:py-14" style={{ background: `radial-gradient(ellipse at 50% 0%, rgba(245,122,12,0.28), transparent 60%), ${PANEL}` }}>
          <span className="inline-block"><AceMark size={84} /></span>
          <h2 className="mt-4 text-2xl font-bold md:text-4xl">Never miss an episode</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/75">
            Follow the ACE Podcast on Facebook to see new episodes first. Got a question about Guyana you want answered in plain
            words? Send it on WhatsApp.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <motion.a
              href={ACE_FACEBOOK_PAGE}
              {...external}
              whileHover={{ scale: 1.04, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={spring}
              className="flex items-center justify-center gap-2 rounded-lg px-6 sm:pl-4 py-3 font-bold"
              style={{ background: ORANGE, color: '#0F172A' }}
            >
              <Facebook className="h-5 w-5" />Follow on Facebook
            </motion.a>
            <motion.a
              href={topicLink}
              {...external}
              whileHover={{ scale: 1.04, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={spring}
              className="flex items-center justify-center gap-2 rounded-lg bg-white/10 px-6 sm:pl-4 py-3 font-bold text-white"
            >
              <WhatsAppIcon className="h-5 w-5" />Suggest a topic
            </motion.a>
          </div>
        </div>
      </section>

      <footer className="mx-[4vw] mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-sm text-white/55 md:flex-row">
        <p className="text-center md:text-left">
          <span className="block">ACE stands for A Chance to Elevate</span>
          <span className="block">A show by Dr. Stefan Gravesande</span>
        </p>
        <p className="font-bold tracking-wider" style={{ color: ORANGE_LIGHT }}>Think. Prove. Improve.</p>
      </footer>

      {createPortal(
        <AnimatePresence>
          {open && <EpisodeSheet key="sheet" ep={open} onClose={closeEpisode} onOpen={openEpisode} />}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
};

export default AcePodcast;

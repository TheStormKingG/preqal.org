import React from 'react';
import { Download, FolderDown, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import ScrollReveal from '../components/ui/ScrollReveal';
import SEO from '../components/SEO';
import Footer from '../components/Footer';
import SlideDeck, { useBelowWidth, useDeck, DeckAssemble, type DeckSlide } from '../components/SlideDeck';
import { useWhatsApp } from '../components/WhatsAppContact';
import { trackEvent } from '../src/analytics/ga';

/* ─── Free template library — direct downloads, no form ─── */
export interface TemplateDoc {
  /** Picture of the file itself, in public/images/templates/ (see
      scripts/generate-template-thumbs.py). */
  thumb: string;
  thumbAlt: string;
  docId: string;
  title: string;
  desc: string;
  file: string;
  type: 'Word' | 'Excel';
  size: string;
}

export const TEMPLATES: TemplateDoc[] = [
  {
    thumb: 'business-plan-workbook',
    thumbAlt: 'First page of the Business Plan Workbook',
    docId: 'BPW-01',
    title: 'Business Plan Workbook',
    desc: 'A fill-in workbook that walks you through a complete business plan — your offer, market, the money, and a built-in quality system. Built for our Sunday training sessions.',
    file: 'Business-Plan-Workbook.docx',
    type: 'Word',
    size: '443 KB',
  },
  {
    thumb: 'qhse-policy',
    thumbAlt: 'First page of the QHSE policy template',
    docId: 'POL-01',
    title: 'IMS QHSE Policy',
    desc: 'Your top-level quality, health, safety & environment policy — the document every management system starts with.',
    file: 'YOUR-POL-01-IMS QHSE Policy.docx',
    type: 'Word',
    size: '29 KB',
  },
  {
    thumb: 'document-control-procedure',
    thumbAlt: 'Cover page of the document control procedure template',
    docId: 'PRO-01',
    title: 'IMS Document Control Procedure',
    desc: 'How documents get created, approved, updated, and retired — the backbone procedure auditors always check first.',
    file: 'YOUR-PRO-01-IMS Document Control Procedure.docx',
    type: 'Word',
    size: '257 KB',
  },
  {
    thumb: 'document-master-register',
    thumbAlt: 'Top of the document master register spreadsheet',
    docId: 'RGS-01',
    title: 'IMS Document Master Register',
    desc: 'One register that tracks every document in your system — number, version, owner, and review date.',
    file: 'YOUR-RGS-01-IMS Document Master Register.xlsx',
    type: 'Excel',
    size: '77 KB',
  },
  {
    thumb: 'competency-register',
    thumbAlt: 'Training topics in the competency register spreadsheet',
    docId: 'RGS-05',
    title: 'IMS Competency Register',
    desc: 'Track who is trained on what, when they were assessed, and when refreshers are due.',
    file: 'YOUR-RGS-05-IMS Competency Register.xlsx',
    type: 'Excel',
    size: '36 KB',
  },
  {
    thumb: 'risk-assessment-register',
    thumbAlt: 'Risk scoring grid in the risk assessment register spreadsheet',
    docId: 'RGS-08',
    title: 'IMS Risk Assessment Register',
    desc: 'Name your risks, score them, assign controls — the register that turns worry into a plan.',
    file: 'YOUR-RGS-08-IMS Risk Assessment Register.xlsx',
    type: 'Excel',
    size: '85 KB',
  },
];


/* The picture is the card's full width on a phone, and sits beside the words
   from sm up. */
const THUMB_SIZES = '(min-width: 1024px) 232px, (min-width: 768px) 300px, (min-width: 640px) 232px, calc(100vw - 68px)';

/* ─── Page blocks, shared by the scrolling layout and the mobile deck ─── */

const Hero: React.FC = () => (
  <>
  {/* ── HERO ── */}
  {/* Not overflow-hidden: the section is narrower than the slide, so clipping
      the glow to it cut the glow into a faint square. The slide clips at the
      screen's edge instead, and the gradient fades out before its own box ends. */}
  <section className="pt-20 pb-14 relative">
    <div
      aria-hidden="true"
      data-hero-glow
      className="absolute top-0 right-0 w-[500px] h-[500px] pointer-events-none"
      style={{
        background:
          'radial-gradient(circle closest-side, rgba(245,158,11,0.07) 0%, rgba(245,158,11,0.045) 40%, rgba(245,158,11,0.015) 72%, transparent 98%)',
        transform: 'translate(25%, -30%)',
      }}
    />
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative">
      <motion.p
        className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4"
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.05 }}
      >
        Free templates · No forms, no strings
      </motion.p>
      <motion.h1
        className="text-4xl sm:text-5xl font-black text-slate-900 leading-[1.08] mb-5"
        initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        Start building before<br />
        <em style={{ color: '#b45309' }}>you spend a penny.</em>
      </motion.h1>
      <motion.p
        className="text-lg text-slate-500 leading-relaxed max-w-xl mx-auto"
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.28 }}
      >
        Six professional templates — including our Business Plan Workbook and the same
        foundation our consultants install on day one. Click, download, use. That's it.
      </motion.p>
    </div>
  </section>
  </>
);

const seedOf = (id: string) => {
  let h = 0;
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) % 997;
  return h;
};

/* Declared at module scope, NOT inside TemplateCards. A component defined in
   another component's body is a new type on every render, so React unmounts
   and remounts the subtree rather than updating it — DeckAssemble then
   remounts with initial={false} and paints straight at its target, with
   nothing left to animate. Measured before the fix: cards travelled 600px in
   under 117ms against a configured 780ms, which reads as no motion at all. */
const CardEntrance: React.FC<{ i: number; id: string; deck: boolean; children: React.ReactNode }> =
  ({ i, id, deck, children }) =>
    deck ? (
      <DeckAssemble seed={seedOf(id)} spread={600} from={i % 2 === 0 ? 'left' : 'right'}>
        {children}
      </DeckAssemble>
    ) : (
      <ScrollReveal delay={i * 70} yFrom={16}>{children}</ScrollReveal>
    );

const TemplateCards: React.FC<{ items: TemplateDoc[]; base: string }> = ({ items, base }) => {
  const deck = useDeck();
  /* In the deck a card assembles from scatter; on the long-scroll page it
     reveals on entering view. One entrance or the other, never both stacked —
     two animations on one element read as a stutter, not as richness. */
  /* Seed from the document id, not the index within the slide. Indexed by
     position, every card slide would use seeds 0 and 1 and the three of them
     would throw their cards along identical paths — three slides running the
     same two trajectories reads as a mechanism, which is the opposite of the
     effect. A per-document seed gives each card its own. */
  /* Cards alternate sides rather than taking a measured bearing. They are a
     stack of full-width rows: every one of them centres horizontally, so a
     measured bearing would be near-vertical for all six and they would arrive
     as one column dropping in. Alternating left/right is the thing that reads
     as a stack assembling. */
  return (
  <div className="flex flex-col gap-4">
      {items.map((t, i) => (
        <CardEntrance key={t.docId} i={i} id={t.docId} deck={!!deck}>
          <motion.div
            whileHover={{ y: -3, boxShadow: '10px 12px 28px rgba(163,177,198,0.52), -5px -5px 18px rgba(255,255,255,0.95)' }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            data-template-card
            className="rounded-2xl p-4 lg:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 lg:gap-7"
            style={{
              background: 'rgba(255,255,255,0.72)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              boxShadow: '7px 8px 20px rgba(163,177,198,0.45), -4px -4px 14px rgba(255,255,255,0.9)',
              border: '1.5px solid rgba(255,255,255,0.92)',
            }}
          >
            {/* The file itself, so a reader sees what they will get. The box
                holds the pictures' own 4:3, so nothing is cropped off. */}
            <picture
              className="block w-full sm:w-[232px] md:w-[300px] lg:w-[232px] aspect-[4/3] flex-shrink-0 rounded-xl overflow-hidden bg-white"
              style={{ boxShadow: '0 0 0 1px rgba(148,163,184,0.35), 4px 5px 14px rgba(163,177,198,0.6)' }}
            >
              <source type="image/avif" srcSet={`${base}images/templates/${t.thumb}-480.avif 480w, ${base}images/templates/${t.thumb}-960.avif 960w`} sizes={THUMB_SIZES} />
              <source type="image/webp" srcSet={`${base}images/templates/${t.thumb}-480.webp 480w, ${base}images/templates/${t.thumb}-960.webp 960w`} sizes={THUMB_SIZES} />
              <img
                src={`${base}images/templates/${t.thumb}-480.webp`}
                alt={t.thumbAlt}
                className="block w-full h-full object-cover"
                width="480"
                height="360"
                loading="lazy"
                decoding="async"
              />
            </picture>
            {/* mb-0! below: the phone text rhythm in index.css puts a margin
                under every heading and paragraph, which pushed the title off
                its badge's line. */}
            <div className="flex-grow min-w-0 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8">
              <div className="flex-grow min-w-0">
                <div className="flex items-center gap-x-3 gap-y-1.5 mb-1.5 lg:mb-2 flex-wrap">
                  <span className="text-[11px] lg:text-[13px] font-extrabold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200/60 px-3 py-0.5 rounded-full">
                    {t.docId}
                  </span>
                  <h2 className="text-lg md:text-xl lg:text-2xl font-bold text-slate-900 leading-snug mb-0!">{t.title}</h2>
                </div>
                <p className="text-sm md:text-base lg:text-lg text-slate-500 leading-relaxed lg:leading-normal mb-0!">{t.desc}</p>
                <p className="text-xs md:text-sm lg:text-base text-slate-400 mt-1.5 mb-0!">{t.type} · {t.size}</p>
              </div>
              <motion.a
                whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 340, damping: 22 }}
                href={`${base}templates/${encodeURIComponent(t.file)}`}
                onClick={() => trackEvent('template_download', { doc_id: t.docId, title: t.title, scope: 'single' })}
                download
                className="inline-flex items-center justify-center gap-2 lg:gap-2.5 w-full sm:w-auto sm:self-start lg:self-auto pl-4 pr-6 lg:pl-5 lg:pr-7 py-3 lg:py-3.5 rounded-xl text-slate-900 font-bold text-base lg:text-lg flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '4px 4px 12px rgba(217,119,6,0.35), -2px -2px 8px rgba(255,255,255,0.6)' }}
              >
                <Download className="h-5 w-5" /> Download
              </motion.a>
            </div>
          </motion.div>
        </CardEntrance>
      ))}
  </div>
  );
};

const DownloadAll: React.FC<{ base: string }> = ({ base }) => (
  <>
  {/* Download all */}
  <ScrollReveal yFrom={16} delay={120}>
    <div
      className="mt-8 rounded-2xl p-6 sm:p-7 flex items-center gap-4 flex-col sm:flex-row text-center sm:text-left"
      style={{ background: '#e0e5ec', boxShadow: 'inset 4px 4px 12px rgba(163,177,198,0.5), inset -3px -3px 8px rgba(255,255,255,0.8)' }}
    >
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: '#e0e5ec', boxShadow: '4px 4px 10px rgba(163,177,198,0.55), -4px -4px 10px rgba(255,255,255,0.85)' }}
      >
        <FolderDown className="h-5 w-5 text-amber-600" />
      </div>
      <div className="flex-grow">
        <p className="text-base font-bold text-slate-900">Want everything at once?</p>
        <p className="text-sm text-slate-500">All six templates in one ZIP — 821 KB.</p>
      </div>
      <motion.a
        whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 340, damping: 22 }}
        href={`${base}premium-templates.zip`}
        onClick={() => trackEvent('template_download', { doc_id: 'ALL', title: 'All templates', scope: 'zip' })}
        download
        className="tap inline-flex items-center gap-2 pl-[14.5px] pr-[22.5px] py-[12.5px] rounded-xl text-amber-600 font-bold text-sm flex-shrink-0"
        style={{ background: '#e0e5ec', boxShadow: '4px 4px 10px #a3b1c6, -4px -4px 10px #ffffff', border: '1.5px solid rgba(245,158,11,0.35)' }}
      >
        <Download className="h-4 w-4" /> Download all (ZIP)
      </motion.a>
    </div>
  </ScrollReveal>
  </>
);

const NextStep: React.FC<{ openWhatsApp: (source?: unknown) => void }> = ({ openWhatsApp }) => (
  <>
  {/* Next step */}
  <ScrollReveal yFrom={16} delay={160}>
    <div className="mt-10 text-center">
      <p className="text-sm text-slate-500 leading-relaxed max-w-md mx-auto mb-4">
        Templates are the starting point. A system built around <em className="text-amber-600 not-italic font-semibold">your</em> business
        is the destination.
      </p>
      <button
        type="button"
        onClick={() => openWhatsApp('resources_next_step')}
        className="tap inline-flex items-center gap-2 text-sm font-semibold text-amber-600 hover:text-amber-900 transition-colors border-b-2 border-amber-300/50 hover:border-amber-500 pb-0.5"
      >
        Message Dr. Gravesande on WhatsApp <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  </ScrollReveal>
  </>
);

/** A slide holding a run of cards, and whatever the page wants under them. */
const cardSlide = (label: string, body: React.ReactNode, fit = ''): DeckSlide => ({
  label,
  node: (
    <div className="h-full flex items-center px-4 sm:px-6">
      <div className={`w-full max-w-6xl mx-auto deck-fit ${fit}`}>{body}</div>
    </div>
  ),
});

const Resources: React.FC = () => {
  const base = import.meta.env.BASE_URL;
  const { openWhatsApp } = useWhatsApp();
  /* A desktop slide holds more, so the six templates fall 1 / 3 / 2 there with
     the hero carrying the first and the ZIP closing the last. A tablet takes
     them two at a time and gives the closing note its own slide. A phone gives
     each one a slide of its own, so its picture can run the full width. */
  const phone = useBelowWidth();
  const perSlide = useBelowWidth(640) ? 1 : 2;

  const footerSlide: DeckSlide = {
    label: 'Contact & info',
    node: (
      <div className="h-full flex items-center overflow-hidden">
        <div className="deck-fit"><DeckAssemble seed={9} spread={520} from="bottom" className="w-full"><Footer compact /></DeckAssemble></div>
      </div>
    ),
  };

  const slides: DeckSlide[] = phone
    ? [
        {
          label: 'Free templates',
          node: (
            <div className="h-full flex items-center px-4 sm:px-6">
              <div className="deck-fit"><DeckAssemble seed={21} spread={560} className="w-full"><Hero /></DeckAssemble></div>
            </div>
          ),
        },
        ...Array.from({ length: TEMPLATES.length / perSlide }, (_, k) => k * perSlide).map((from) =>
          cardSlide(
            perSlide === 1 ? `Template ${from + 1}` : `Templates ${from + 1} and ${from + 2}`,
            <TemplateCards items={TEMPLATES.slice(from, from + perSlide)} base={base} />,
            perSlide === 1 ? 'deck-single' : '',
          ),
        ),
        cardSlide(
          'Take it further',
          <>
            <DownloadAll base={base} />
            <NextStep openWhatsApp={openWhatsApp} />
          </>,
        ),
        footerSlide,
      ]
    : [
        {
          label: 'Free templates',
          node: (
            <div className="h-full flex items-center px-4 sm:px-6">
              <div className="w-full max-w-6xl mx-auto deck-fit">
                <Hero />
                <TemplateCards items={TEMPLATES.slice(0, 1)} base={base} />
              </div>
            </div>
          ),
        },
        cardSlide('Templates 2 to 4', <TemplateCards items={TEMPLATES.slice(1, 4)} base={base} />),
        cardSlide(
          'Templates 5 and 6',
          <>
            <TemplateCards items={TEMPLATES.slice(4, 6)} base={base} />
            <DownloadAll base={base} />
          </>,
        ),
        footerSlide,
      ];
  return (
    <>
      <SEO pageKey="resources" />
      <SlideDeck slides={slides} />
    </>
  );
};

export default Resources;

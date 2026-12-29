import React from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays } from 'lucide-react';
import { motion } from 'framer-motion';
import SEO from '../components/SEO';
import ScrollReveal from '../components/ui/ScrollReveal';
import { liftButton, liftCard, MotionLink } from '../components/ui/lift';
import FaqList from '../components/FaqList';
import CopyButton from '../components/CopyButton';
import { whatsAppLink, trackWhatsAppClick, WhatsAppIcon } from '../components/WhatsAppContact';
import { GUIDES, type Guide } from '../data/guides';
import { postsForGuide } from '../data/blog';
import { href } from '../lib/paths';

/* ────────────────────────────────────────────────────────────────────────────
   Cornerstone guides — long-form informational content targeting the
   questions Guyanese businesses actually ask Google and AI assistants.
   Each guide carries Article + FAQPage schema and funnels to one service.
   ──────────────────────────────────────────────────────────────────────────── */

const BASE_URL = 'https://preqal.org';

/* The guide card's picture is half the card, and the card sits in the same
   768px column the Journal uses. */
const GUIDE_THUMB_SIZES = '(max-width: 640px) 100vw, 384px';
const guideThumb = (g: Guide) =>
  `${import.meta.env.BASE_URL}${g.thumbnail.src.replace(/^\//, '')}`;


const glassCard = {
  background: 'rgba(255,255,255,0.72)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  boxShadow: '7px 8px 20px rgba(163,177,198,0.45), -4px -4px 14px rgba(255,255,255,0.9)',
  border: '1.5px solid rgba(255,255,255,0.92)',
} as React.CSSProperties;

const dayOf = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });

const articleSchema = (g: Guide) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  '@id': `${BASE_URL}/guides/${g.slug}#article`,
  headline: g.title.split('|')[0].trim(),
  description: g.description,
  datePublished: g.published,
  dateModified: g.updated ?? g.published,
  inLanguage: 'en',
  author: { '@type': 'Person', name: 'Dr. Stefan Gravesande', url: `${BASE_URL}/contact` },
  publisher: { '@id': `${BASE_URL}/#organization` },
  mainEntityOfPage: `${BASE_URL}/guides/${g.slug}`,
});

const faqSchema = (g: Guide) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: g.faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
});

const GuideArticle: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) return <Navigate to="/guides" replace />;

  const others = GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <>
      <SEO
        pageKey="home"
        customData={{
          title: guide.title,
          description: guide.description,
          canonical: `${BASE_URL}/guides/${guide.slug}/`,
          ogType: 'article',
        }}
        extraSchemas={[articleSchema(guide), faqSchema(guide)]}
      />
      <div className="min-h-screen pb-20">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
          <motion.p
            className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          >
            Preqal Guides · Plain-language answers
          </motion.p>
          <motion.h1
            className="text-4xl sm:text-5xl font-black text-slate-900 leading-[1.1] mb-5"
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            {guide.h1}
          </motion.h1>
          {/* How old an answer about prices and rules is, before it is read. */}
          <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-3 gap-y-1 text-sm text-slate-400 mb-6">
            <span className="font-semibold text-slate-700">Dr. Stefan Gravesande</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              {guide.updated ? 'Last updated' : 'Written'}{' '}
              <time dateTime={guide.updated ?? guide.published}>{dayOf(guide.updated ?? guide.published)}</time>
            </span>
            <span aria-hidden="true" className="hidden sm:inline print:hidden">·</span>
            <CopyButton text={`${BASE_URL}/guides/${guide.slug}/`} label="Copy link" />
          </div>
          <motion.p
            className="text-lg text-slate-500 leading-relaxed mb-10"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.2 }}
          >
            {guide.intro}
          </motion.p>

          {guide.applyBox && (
            <motion.aside
              className="rounded-2xl p-6 mb-10"
              style={{ ...glassCard, borderLeft: '4px solid #f59e0b' }}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.28 }}
            >
              <h2 className="text-lg font-bold text-slate-900 mb-2">{guide.applyBox.heading}</h2>
              <p className="text-base text-slate-600 leading-relaxed mb-4">{guide.applyBox.text}</p>
              <motion.a
                href={guide.applyBox.url}
                target="_blank"
                rel="noopener noreferrer"
                className="tap inline-flex items-center gap-2 text-sm font-semibold text-amber-600 border-b-2 border-amber-300/50 hover:border-amber-500 pb-0.5"
                whileHover={{ x: 2 }}
              >
                {guide.applyBox.linkLabel} <ArrowRight className="h-3.5 w-3.5" />
              </motion.a>
            </motion.aside>
          )}

          {guide.sections.map((s) => (
            <ScrollReveal key={s.h2} yFrom={14}>
              <section className="mb-9">
                <h2 className="text-2xl font-bold text-slate-900 mb-4">{s.h2}</h2>
                {s.paras.map((p) => (
                  <p key={p.slice(0, 24)} className="text-base text-slate-600 leading-relaxed mb-4">{p}</p>
                ))}
              </section>
            </ScrollReveal>
          ))}

          {/* FAQ */}
          <ScrollReveal yFrom={14}>
            <h2 className="text-2xl font-bold text-slate-900 mb-5">Quick answers</h2>
          </ScrollReveal>
          <div className="mb-12">
            <FaqList key={guide.slug} items={guide.faqs} />
          </div>

          {/* CTA */}
          <ScrollReveal yFrom={16}>
            <div
              className="rounded-3xl p-9 text-center mb-12"
              style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 60%, #b45309 100%)', boxShadow: '10px 10px 28px rgba(180,83,9,0.3)' }}
            >
              <h2 className="text-2xl font-bold text-slate-900 mb-3">Ready to walk this road with help?</h2>
              <p className="text-slate-800 mb-6 max-w-md mx-auto">
                Preqal {guide.serviceName} was built for exactly this journey. One message starts everything.
              </p>
              <div className="flex items-center justify-center gap-5 flex-wrap">
                <motion.a
                  {...liftButton}
                  href={whatsAppLink(guide.waKey)}
                  onClick={() => trackWhatsAppClick(guide.waKey, 'guide_article')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 pl-5 pr-7 py-3.5 rounded-xl font-bold text-amber-700 text-sm"
                  style={{ background: 'rgba(255,255,255,0.95)' }}
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#25D366]" /> Message Dr. Gravesande
                </motion.a>
                <Link
                  to={href(`/services/${guide.serviceSlug}`)}
                  className="tap text-sm font-semibold text-white/90 hover:text-white border-b border-white/40 pb-0.5"
                >
                  About {guide.serviceName} <ArrowRight className="inline h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </ScrollReveal>

          {/* Other guides */}
          <ScrollReveal yFrom={12}>
            {postsForGuide(guide.slug).length > 0 && (
              <div className="mb-10">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">From the Journal</p>
                <div className="flex flex-col -my-2.5 md:-my-1.5">
                  {postsForGuide(guide.slug).map((bp) => (
                    <Link key={bp.slug} to={href(`/blog/${bp.slug}`)} className="py-2.5 md:py-1.5 text-base font-semibold text-amber-700 hover:text-amber-900">
                      {bp.title.split('|')[0].trim()}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">More guides</p>
            <div className="flex flex-col gap-3">
              {others.map((o) => (
                <MotionLink
                  {...liftCard}
                  key={o.slug}
                  to={href(`/guides/${o.slug}`)}
                  className="flex items-center gap-3 rounded-2xl p-5 group"
                  style={glassCard}
                >
                  <BookOpen className="h-4 w-4 text-amber-600 flex-shrink-0" />
                  <span className="flex-grow text-sm font-semibold text-slate-700">{o.title.split('|')[0].trim()}</span>
                  <ArrowRight className="h-4 w-4 text-amber-600 flex-shrink-0 transition-transform group-hover:translate-x-1" />
                </MotionLink>
              ))}
            </div>
          </ScrollReveal>
        </article>
      </div>
    </>
  );
};

export const GuidesIndex: React.FC = () => (
  <>
    <SEO
      pageKey="home"
      customData={{
        title: 'Guides | HACCP, ISO & Export Answers for Guyana | Preqal',
        description:
          'Plain-language guides for Guyanese businesses. HACCP certification, ISO 9001 costs, and how to export food from Guyana, written by Preqal.',
        canonical: `${BASE_URL}/guides/`,
      }}
    />
    <div className="min-h-screen pb-20">
      <section className="pt-20 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">Preqal Guides</p>
          <h1 className="text-4xl sm:text-5xl font-black text-slate-900 leading-[1.08] mb-5">
            Plain answers to the questions<br />
            <em style={{ color: '#b45309' }}>everyone asks us.</em>
          </h1>
          <p className="text-lg text-slate-500 leading-relaxed">
            No jargon and no gatekeeping. These guides give you the whole road map, whether
            you work with Preqal or walk it alone.
          </p>
        </div>
      </section>
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto flex flex-col gap-4">
          {GUIDES.map((g, i) => (
            <ScrollReveal key={g.slug} yFrom={16} delay={i * 60}>
              <MotionLink
                {...liftCard}
                to={href(`/guides/${g.slug}`)}
                className="group block rounded-2xl overflow-hidden sm:flex sm:items-stretch"
                style={glassCard}
              >
                {/* Same treatment as the Journal card: half the card, run to
                    its edges, and the image fills the picture absolutely
                    because a percentage height has nothing to resolve against
                    inside a stretched flex item. */}
                <picture className="relative block w-full h-44 sm:h-auto sm:w-1/2 shrink-0 self-stretch">
                  <source
                    type="image/avif"
                    srcSet={`${guideThumb(g)}-800.avif 800w, ${guideThumb(g)}-1200.avif 1200w`}
                    sizes={GUIDE_THUMB_SIZES}
                  />
                  <source
                    type="image/webp"
                    srcSet={`${guideThumb(g)}-800.webp 800w, ${guideThumb(g)}-1200.webp 1200w`}
                    sizes={GUIDE_THUMB_SIZES}
                  />
                  <img
                    src={`${guideThumb(g)}-800.jpg`}
                    alt={g.thumbnail.alt}
                    width={1200}
                    height={800}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    {...(i === 0 ? ({ fetchpriority: 'high' } as Record<string, string>) : {})}
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </picture>
                <span className="block min-w-0 p-6 sm:w-1/2 sm:flex sm:flex-col sm:justify-center">
                  <span className="block text-base font-bold text-slate-900">{g.title.split('|')[0].trim()}</span>
                  <span className="block text-sm text-slate-500 leading-snug mb-3">{g.description}</span>
                  {/* The arrow moves inside the words. Left as a sibling it became
                      a third item in the row and the halves stopped being halves. */}
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-600">
                    Read it
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </MotionLink>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  </>
);

export default GuideArticle;

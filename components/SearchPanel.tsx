import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import { GUIDES } from '../data/guides';
import { POSTS, type BlogBlock } from '../data/blog';
import { ACE_EPISODES } from '../data/acePodcast';
import { SERVICE_PAGES } from '../pages/ServiceLanding';
import { TEMPLATES } from '../pages/Resources';
import { href } from '../lib/paths';
import { marked, search, type SearchDoc } from '../lib/siteSearch';
import { trackEvent } from '../src/analytics/ga';
import { useWhatsApp, WhatsAppIcon } from './WhatsAppContact';

/* The search box and its answers. Everything it knows is read from the same
   data the pages are drawn from, so a new Journal post, guide or episode can
   be found the day it goes up, with nothing to keep in step by hand. */

const name = (title: string) => title.split('|')[0].trim();

const blockText = (b: BlogBlock): string =>
  b.kind === 'list' ? b.items.join(' ') : b.kind === 'figure' || b.kind === 'photo' ? b.caption : b.text;

/* Shown before anything is typed: the way to every part of the site. */
const PLACES: SearchDoc[] = [
  { kind: 'Page', title: 'All services', summary: 'Six services, from business plan to QHSE software', to: '/services', keywords: 'consulting help offer iso haccp' },
  { kind: 'Page', title: 'Guides', summary: 'ISO cost, HACCP, exporting food and the development bank loan', to: '/guides', keywords: 'how to help answers' },
  { kind: 'Page', title: 'The Preqal Journal', summary: 'Notes on quality, business performance and safety. One a week', to: '/blog', keywords: 'blog articles news posts' },
  { kind: 'Page', title: 'Free templates', summary: 'Six Word and Excel files, no form to fill in', to: '/resources', keywords: 'download policy register procedure' },
  { kind: 'Page', title: 'Business Growth Assessment', summary: 'Answer a few questions and ask for a quote', to: '/business-growth-assessment', keywords: 'quote price investment size' },
  { kind: 'Page', title: 'ACE Podcast', summary: "Dr. Gravesande's show, every episode", to: '/ace', keywords: 'video watch listen show' },
  { kind: 'Page', title: 'Contact', summary: 'Send a message, or read about Dr. Gravesande', to: '/contact', keywords: 'phone email address whatsapp about founder stefan location' },
];

const DOCS: SearchDoc[] = [
  ...PLACES,
  ...SERVICE_PAGES.map((s) => ({
    kind: 'Service',
    title: s.name,
    summary: s.description,
    to: `/services/${s.slug}`,
    keywords: s.pricing ? `price cost fee ${s.pricing.amount}` : undefined,
    body: [
      s.intro, ...s.body, s.audience, ...s.deliverables,
      ...(s.schedule ?? []).flatMap((d) => [d.title, d.desc]),
      ...(s.pricing ? [s.pricing.unit, ...s.pricing.terms.flatMap((t) => [t.label, t.desc]), s.pricing.note] : []),
      ...s.faqs.flatMap((f) => [f.q, f.a]),
    ].join(' '),
  })),
  ...GUIDES.map((g) => ({
    kind: 'Guide',
    title: name(g.title),
    summary: g.description,
    to: `/guides/${g.slug}`,
    body: [
      g.intro, g.applyBox?.heading ?? '', g.applyBox?.text ?? '',
      ...g.sections.flatMap((s) => [s.h2, ...s.paras]),
      ...g.faqs.flatMap((f) => [f.q, f.a]),
    ].join(' '),
  })),
  ...POSTS.map((p) => ({
    kind: 'Journal',
    title: name(p.title),
    summary: p.description,
    to: `/blog/${p.slug}`,
    body: [
      p.body.hero.standfirst,
      ...p.body.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)]),
      ...(p.body.faqs ?? []).flatMap((f) => [f.q, f.a]),
    ].join(' '),
  })),
  ...TEMPLATES.map((t) => ({
    kind: 'Template',
    title: t.title,
    summary: t.desc,
    to: '/resources',
    keywords: `${t.docId} ${t.type} free download`,
  })),
  ...ACE_EPISODES.map((e) => ({
    kind: 'Podcast',
    title: `${e.label}: ${e.title}`,
    summary: e.summary,
    to: `/ace?ep=${e.slug}`,
    keywords: `${e.topic} ace podcast`,
  })),
  { kind: 'Page', title: 'Privacy Policy', summary: 'What the site collects, and why', to: '/privacy-policy', keywords: 'cookies data personal' },
  { kind: 'Page', title: 'Terms of Service', summary: 'The terms for using this site', to: '/terms-of-service', keywords: 'legal conditions' },
];

const SearchPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { openWhatsApp } = useWhatsApp();
  const asked = query.trim().length > 1;
  const hits = useMemo(() => (asked ? search(DOCS, query) : []), [asked, query]);
  const rows = asked ? hits.map((h) => ({ doc: h.doc, line: h.line })) : PLACES.map((doc) => ({ doc, line: doc.summary }));

  useEffect(() => {
    input.current?.focus();
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = was; };
  }, []);

  const links = () => Array.from(box.current?.querySelectorAll<HTMLElement>('[data-result]') ?? []);

  /* The keys stay in the box: the pages underneath use the arrows, the space
     bar and a sideways swipe to move, and must not hear these. */
  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const all = links();
      const next = all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1);
      if (next < 0) input.current?.focus();
      else all[Math.min(next, all.length - 1)]?.focus();
      return;
    }
    if (e.key !== 'Tab') return;
    const stops = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button, input') ?? []);
    const [first, last] = [stops[0], stops[stops.length - 1]];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  };
  const keep = (e: React.SyntheticEvent) => e.stopPropagation();

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center sm:p-6 sm:pt-[12vh] print:hidden"
      onKeyDown={onKeyDown}
      onPointerDown={keep}
      onPointerMove={keep}
      onWheel={keep}
    >
      <motion.div
        className="absolute inset-0"
        style={{ background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Search the site"
        className="relative w-full sm:max-w-xl rounded-b-3xl sm:rounded-3xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[76dvh]"
        style={{ background: '#e0e5ec', boxShadow: '14px 16px 40px rgba(15,23,42,0.35), -6px -6px 20px rgba(255,255,255,0.25)' }}
        initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
      >
        <div className="h-1 w-full flex-shrink-0" style={{ background: 'linear-gradient(90deg, #f59e0b, #d97706)' }} />
        <form
          role="search"
          className="flex items-center gap-3 p-4 sm:p-5 flex-shrink-0"
          onSubmit={(e) => { e.preventDefault(); if (asked) links()[0]?.click(); }}
        >
          <label className="flex flex-grow min-w-0 items-center gap-3 rounded-xl px-4 bg-[#e0e5ec] shadow-[inset_3px_3px_6px_#a3b1c6,inset_-3px_-3px_6px_#ffffff] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-slate-900">
            <Search className="h-5 w-5 flex-shrink-0 text-amber-600" aria-hidden="true" />
            <span className="sr-only">Search the site</span>
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try ISO cost, HACCP or loan"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              /* 16px: anything smaller and an iPhone zooms the page on tap. */
              className="search-field w-full min-w-0 h-12 bg-transparent text-base text-slate-900 placeholder-slate-500 [&::-webkit-search-cancel-button]:hidden"
            />
          </label>
          <motion.button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.95 }}
            className="h-11 w-11 flex-shrink-0 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800"
            style={{ background: '#e0e5ec', boxShadow: '3px 3px 8px rgba(163,177,198,0.5), -3px -3px 8px rgba(255,255,255,0.85)' }}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </motion.button>
        </form>

        <p className="sr-only" role="status">
          {asked ? (hits.length ? `${hits.length} ${hits.length === 1 ? 'result' : 'results'}` : 'Nothing found') : ''}
        </p>

        <div className="overflow-y-auto min-h-0 px-3 sm:px-4 pb-4" style={{ overscrollBehavior: 'contain' }}>
          {!asked && (
            <p className="px-2 pb-2 mb-0! text-[11px] font-bold uppercase tracking-widest text-slate-400">Where to go</p>
          )}
          {asked && !hits.length ? (
            <div className="px-2 pb-3">
              <p className="text-base font-bold text-slate-900 mb-1!">Nothing found for &ldquo;{query.trim()}&rdquo;.</p>
              <p className="text-sm text-slate-500 leading-relaxed mb-4!">Try one shorter word, or ask Dr. Gravesande.</p>
              <motion.button
                type="button"
                onClick={() => { onClose(); openWhatsApp('search_nothing_found'); }}
                whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 340, damping: 22 }}
                className="inline-flex items-center gap-2 pl-4 pr-6 py-3.5 rounded-xl text-slate-900 font-bold text-sm"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '4px 4px 12px rgba(217,119,6,0.35), -2px -2px 8px rgba(255,255,255,0.6)' }}
              >
                <WhatsAppIcon className="h-4 w-4" /> Message Dr. Gravesande
              </motion.button>
            </div>
          ) : (
            <ul>
              {rows.map(({ doc, line }) => (
                <li key={`${doc.kind}-${doc.title}`}>
                  <Link
                    data-result
                    to={href(doc.to)}
                    onClick={() => { trackEvent('search_result', { page_path: doc.to }); onClose(); }}
                    className="group flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-white/70 focus-visible:bg-white/70 transition-colors"
                  >
                    <span className="min-w-0 flex-grow">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-base font-bold text-slate-900 leading-snug">{doc.title}</span>
                        {asked && <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">{doc.kind}</span>}
                      </span>
                      <span className="block text-sm text-slate-500 leading-snug">
                        {asked
                          ? marked(line, query).map((part, i) =>
                              part.hit ? <mark key={i} className="bg-amber-200/70 text-slate-900 rounded-sm">{part.text}</mark> : part.text)
                          : line}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 flex-shrink-0 text-amber-600 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
};

export default SearchPanel;

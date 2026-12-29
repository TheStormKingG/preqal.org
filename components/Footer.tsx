import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, Linkedin, Facebook, Youtube, MapPin, Phone, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GLOBAL_STANDARDS_DATA } from '../data/globalStandards';
import { useWhatsApp, WhatsAppIcon } from './WhatsAppContact';
import { useLogoIntro } from './LogoIntro';
import { useDeck } from './SlideDeck';
import CopyButton from './CopyButton';
import { href } from '../lib/paths';

/* On a phone each link is 44px tall, so a thumb hits the one it aimed at. From
   md up a mouse does the aiming, and the lines sit closer. */
const footerLink = 'block py-3 md:py-1 text-slate-500 hover:text-amber-600 transition-colors duration-200';

const FOOTER_COMPLIANCE_PANEL_ID = 'footer-compliance-standards-panel';

const FooterComplianceStandards: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const panelContentRef = useRef<HTMLDivElement>(null);
  const [panelMaxHeight, setPanelMaxHeight] = useState<string>('0px');
  const expandedItem = expandedId ? GLOBAL_STANDARDS_DATA.find((i) => i.id === expandedId) : undefined;

  const toggle = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  useEffect(() => {
    const el = panelContentRef.current;
    let raf = 0;
    let ro: ResizeObserver | null = null;

    if (!expandedItem || !el) {
      // Collapsed — schedule height reset outside the synchronous effect body
      raf = requestAnimationFrame(() => setPanelMaxHeight('0px'));
    } else {
      // Initial measurement + live resize tracking via ResizeObserver
      ro = new ResizeObserver(() => {
        setPanelMaxHeight(`${el.scrollHeight}px`);
      });
      ro.observe(el);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [expandedItem]);

  return (
    <div className="w-full min-w-0">
      <div className={`flex flex-wrap gap-x-2 text-xs font-mono text-slate-500 ${compact ? 'gap-y-5 lg:gap-y-4 [--tap:48px] lg:[--tap:44px]' : 'gap-y-4 [--tap:44px]'}`}>
        {GLOBAL_STANDARDS_DATA.map((item) => (
          <button
            key={item.id}
            type="button"
            id={`footer-standard-btn-${item.id}`}
            aria-expanded={expandedId === item.id}
            aria-controls={FOOTER_COMPLIANCE_PANEL_ID}
            onClick={() => toggle(item.id)}
            className={`tap cursor-pointer px-3 py-1.5 rounded-lg font-mono text-xs transition-colors hover:text-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 ${
              expandedId === item.id ? 'neu-raised-sm text-slate-600' : 'neu-pressed-sm text-slate-500'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        id={FOOTER_COMPLIANCE_PANEL_ID}
        role="region"
        aria-label={expandedItem ? `Definition: ${expandedItem.label}` : undefined}
        className="collapsible-content overflow-hidden"
        data-open={expandedItem ? 'true' : 'false'}
        style={{ maxHeight: expandedItem ? panelMaxHeight : '0px' }}
      >
        <div ref={panelContentRef} className="mt-2 w-full min-w-0">
          {expandedItem ? (
            <div className="neu-pressed-sm rounded-xl px-3 py-3 text-left text-sm leading-relaxed text-slate-600 w-full font-sans">
              {expandedItem.definition}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

/* `compact` is for the home deck's last slide, where the footer has to fit a
   single phone screen. It trims the rhythm and drops the three link columns
   below lg — those links live in the nav and in the phase slides above. Every
   other page renders the full footer. */
const Footer: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { openWhatsApp } = useWhatsApp();
  const { play: playIntro, warm: warmIntro } = useLogoIntro();
  /* On the slide pages the footer is the last slide, up to eight swipes from
     the first; everywhere else it is the foot of a page that scrolls. */
  const deck = useDeck();
  const toTop = () => {
    if (deck) { deck.goTo(0); return; }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  };
  const social = compact ? 'w-12 h-12 lg:w-11 lg:h-11' : 'w-11 h-11';
  const journey = [
    { name: '01 · Business Plan', to: href('/services/business-plan') },
    { name: '02 · Risk Scan™', to: href('/services/risk-scan') },
    { name: '03 · Systems Builder™', to: href('/services/systems-builder') },
    { name: '04 · Certified Care™', to: href('/services/certified-care') },
    { name: '05 · Export-Ready™', to: href('/services/export-ready') },
    /* Not a numbered phase: the software offer runs alongside the journey
       rather than being a step on it, so it carries no number and no ™. */
    { name: 'QHSE Control software', to: href('/services/qhse-control') },
  ];

  return (
    <footer className={`bg-[#e0e5ec] relative ${compact ? 'pt-6 pb-5 lg:pt-16 lg:pb-12' : 'pt-16 pb-12'}`}>
      {/* Top divider */}
      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${compact ? 'mb-5 lg:mb-12' : 'mb-12'}`}>
        <div className="h-px neu-pressed-sm rounded-full" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`grid grid-cols-1 md:grid-cols-4 ${compact ? 'gap-5 lg:gap-8' : 'gap-8'}`}>
          <div className="col-span-1 md:col-span-1 print:col-span-4">
            <div className="mb-4">
              {/* Every mark on the site is a way home, and every one asks the
                  top bar to play the intro on arrival. */}
              <Link to="/" aria-label="Preqal home" className="tap inline-block" onClick={playIntro} onPointerEnter={warmIntro} onFocus={warmIntro}>
              <picture>
                <source
                  type="image/avif"
                  srcSet={`${import.meta.env.BASE_URL}Preqal%20Logo%20Sep25-9-200.avif 200w, ${import.meta.env.BASE_URL}Preqal%20Logo%20Sep25-9-400.avif 400w`}
                  sizes="165px"
                />
                <source
                  type="image/webp"
                  srcSet={`${import.meta.env.BASE_URL}Preqal%20Logo%20Sep25-9-200.webp 200w, ${import.meta.env.BASE_URL}Preqal%20Logo%20Sep25-9-400.webp 400w`}
                  sizes="165px"
                />
                <img
                  src={`${import.meta.env.BASE_URL}Preqal%20Logo%20Sep25-9-400.webp`}
                  alt="Preqal logo"
                  className="w-auto object-contain transition-transform duration-300 hover:scale-105"
                  style={{ height: '2.5rem' }}
                  width="165"
                  height="40"
                  loading="lazy"
                  decoding="async"
                />
              </picture>
              </Link>
            </div>
            <div className={`mb-5 ${compact ? 'space-y-2 lg:space-y-3' : 'space-y-3'}`}>
              <div className="flex items-center gap-2.5">
                <User className="h-4 w-4 text-amber-600 flex-shrink-0" />
                <p className="text-sm text-slate-500 italic">
                  Founded and led by Dr. Stefan Gravesande, MBBS.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed text-slate-500">
                  90 Waiakabra<br />
                  Soesdyke Linden Highway<br />
                  East Bank Demerara, Guyana
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-amber-600 flex-shrink-0" />
                <a href="tel:+5926335874" className="tap mr-1.5 text-sm text-slate-500 hover:text-amber-600 transition-colors">
                  +592 633 5874
                </a>
                <CopyButton text="+592 633 5874" label="Copy the phone number" iconOnly className="tap [--tap:48px]" />
              </div>
            </div>
            <div className="flex space-x-3 print:hidden">
              <a href="https://linkedin.com/company/preqal" target="_blank" rel="noopener noreferrer" aria-label="Preqal on LinkedIn" className={`${social} rounded-xl flex items-center justify-center neu-raised-sm text-slate-500 hover:text-amber-600 transition-colors`}>
                <Linkedin className="h-5 w-5" />
              </a>
              <a href="https://www.facebook.com/preqal" target="_blank" rel="noopener noreferrer" aria-label="Preqal on Facebook" className={`${social} rounded-xl flex items-center justify-center neu-raised-sm text-slate-500 hover:text-amber-600 transition-colors`}>
                <Facebook className="h-5 w-5" />
              </a>
              <a href="https://www.youtube.com/@Preqal" target="_blank" rel="noopener noreferrer" aria-label="Preqal on YouTube" className={`${social} rounded-xl flex items-center justify-center neu-raised-sm text-slate-500 hover:text-amber-600 transition-colors`}>
                <Youtube className="h-5 w-5" />
              </a>
            </div>
          </div>

          <div className={`print:hidden ${compact ? 'hidden md:contents' : 'grid grid-cols-2 gap-6 md:contents'}`}>
          <div className="md:pt-7">
            <h3 className="text-slate-800 font-semibold mb-1 md:mb-3 tracking-wider uppercase text-sm">THE JOURNEY</h3>
            <ul className="text-sm">
              {journey.map((phase) => (
                <li key={phase.name}>
                  <Link
                    to={phase.to}
                    className={footerLink}
                  >
                    {phase.name}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => openWhatsApp('footer')}
                  className="inline-flex items-center gap-1.5 py-3 md:py-1 whitespace-nowrap text-amber-600 font-semibold hover:text-amber-900 transition-colors duration-200"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" /> WhatsApp Dr. Gravesande
                </button>
              </li>
            </ul>
          </div>

          <div className="md:pt-7">
            <h3 className="text-slate-800 font-semibold mb-1 md:mb-3 tracking-wider uppercase text-sm">COMPANY</h3>
            <ul className="text-sm">
              <li><Link to={href('/blog')} className={footerLink}>Journal</Link></li>
              <li><Link to={href('/guides')} className={footerLink}>Guides</Link></li>
              <li><Link to={href('/resources')} className={footerLink}>Templates</Link></li>
              <li><Link to={href('/contact')} className={footerLink}>Contact</Link></li>
              <li><Link to={href('/preqal-not-prequel')} className={footerLink}>Preqal (Not Prequel)</Link></li>
            </ul>
          </div>
          </div>{/* end mobile 2-col wrapper */}

          <div className="md:pt-7 print:hidden">
            <h3 className="text-slate-800 font-semibold mb-4 tracking-wider uppercase text-sm">COMPLIANCE</h3>
            <p className="text-sm leading-relaxed mb-4 text-slate-500">
              Integrated Quality, Safety & Compliance Systems, built around you wherever you're growing.
            </p>
            <FooterComplianceStandards compact={compact} />
          </div>
        </div>

        <div className={`flex flex-col md:flex-row justify-between items-center text-xs text-slate-400 ${compact ? 'mt-5 pt-4 lg:mt-12 lg:pt-8' : 'mt-12 pt-8'}`}>
          <div className="h-px w-full neu-pressed-sm rounded-full mb-8" />
        </div>
        <div className="flex flex-col md:flex-row justify-between items-center text-xs text-slate-400">
          <p>&copy; {new Date().getFullYear()} Preqal Inc. All rights reserved.</p>
          <div className="flex items-center gap-x-4 mt-4 md:mt-0 print:hidden">
            <Link to={href('/privacy-policy')} className="tap hover:text-slate-600 transition-colors">Privacy Policy</Link>
            <Link to={href('/terms-of-service')} className="tap hover:text-slate-600 transition-colors">Terms of Service</Link>
            <button type="button" onClick={toTop} className="tap inline-flex items-center gap-1 px-2 py-3 -mx-2 -my-3 text-amber-600 font-semibold hover:text-amber-900 transition-colors">
              Back to top <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

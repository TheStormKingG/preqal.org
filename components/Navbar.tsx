import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useWhatsApp, WhatsAppIcon } from './WhatsAppContact';
import { NAV_ITEMS } from './BottomNav';
import LiquidNav from './LiquidNav';
import SiteSearch from './SiteSearch';
import { LogoIntroImage, useLogoIntro } from './LogoIntro';
import { normalizePath } from '../lib/paths';

/* From md up this is the whole navigation. Below md it carries the mark only —
   the three destinations live in BottomNav, within thumb reach. */
const Navbar: React.FC = () => {
  const location = useLocation();
  const { openWhatsApp } = useWhatsApp();
  const intro = useLogoIntro();

  return (
    <header className="fixed w-full z-50 bg-[#e0e5ec]/90 backdrop-blur-xl shadow-[0_4px_8px_#a3b1c6]">
      <nav aria-label="Main">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-12 md:h-20">
          <div className="flex items-center">
            <Link to="/" className="tap flex items-center" onClick={intro.play} onPointerEnter={intro.warm} onFocus={intro.warm}>
              {intro.playing ? (
                <LogoIntroImage className="h-7 md:h-10 w-auto" />
              ) : (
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
                  width="165"
                  height="40"
                  className="h-7 md:h-10 w-auto transition-transform duration-300 hover:scale-105"
                  loading="eager"
                  decoding="async"
                />
              </picture>
              )}
            </Link>
          </div>

          <div className="flex items-center gap-1 md:gap-2 lg:gap-5">
            {/* Desktop nav */}
            <div className="hidden md:block print:hidden">
              <LiquidNav items={NAV_ITEMS} current={normalizePath(location.pathname)} variant="top" className="flex items-center gap-1" />
            </div>

            {/* Search, at every width. One button, not one per layout, so its
                shortcut keys answer once. */}
            <SiteSearch />

            {/* Phone: the one action worth keeping in the chrome. The button
                fills the bar's height so the tap target clears 44px, while the
                pill it draws stays small enough not to crowd the mark. */}
            <button
              type="button"
              onClick={() => openWhatsApp('navbar_mobile')}
              aria-label="WhatsApp Us — message Preqal"
              className="flex h-12 items-center md:hidden print:hidden"
            >
              <span className="inline-flex items-center gap-1.5 pl-3 pr-4 py-2 rounded-full bg-amber-500 text-slate-900 font-bold text-xs whitespace-nowrap neu-raised-sm">
                <WhatsAppIcon className="h-4 w-4 shrink-0" />
                WhatsApp Us
              </span>
            </button>

            <button
              type="button"
              onClick={() => openWhatsApp('navbar_desktop')}
              className="hidden md:inline-flex print:hidden whitespace-nowrap items-center gap-2 pl-4 pr-6 py-3 rounded-full bg-amber-500 text-slate-900 text-sm font-bold hover:bg-amber-400 transition-all neu-raised-sm"
            >
              <WhatsAppIcon className="h-4 w-4" /> WhatsApp Us
            </button>
          </div>
        </div>
      </div>
    </nav>
    </header>
  );
};

export default Navbar;

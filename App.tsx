import React, { useEffect, useRef, useState } from 'react';
import { BrowserRouter as Router, useLocation, useNavigate } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import ReadingAids from './components/ReadingAids';
import RouteSwipe from './components/RouteSwipe';
import { LogoIntroProvider } from './components/LogoIntro';
import AnimatedRoutes from './components/AnimatedRoutes';
import { WhatsAppProvider } from './components/WhatsAppContact';
import CookieConsent from './components/CookieConsent';
import ColourRipple from './components/ColourRipple';
import PullToRefresh, { onRefresh } from './components/PullToRefresh';
import ParticleField, { warp } from './components/ParticleField';
import { initGA, trackPageView, trackLandingView } from './src/analytics/ga';
import { normalizePath } from './lib/paths';

/* Pages that bring their own chrome: the hidden tools, and the ACE Podcast
   page, which runs dark and full-bleed like a streaming app. */
const IMMERSIVE_ROUTES = ['/ace'];
const isImmersive = (pathname: string) =>
  pathname.startsWith('/tools/') || IMMERSIVE_ROUTES.includes(normalizePath(pathname));

const ConditionalNavbar: React.FC = () => {
  const location = useLocation();
  if (isImmersive(location.pathname)) return null;
  return <Navbar />;
};

const ConditionalBottomNav: React.FC = () => {
  const location = useLocation();
  if (isImmersive(location.pathname)) return null;
  return <BottomNav />;
};

/* All three run as a slide deck at every width, and each carries the footer as
   its last slide. A global footer would be a second copy below the deck — and
   would make the page itself scroll, which is exactly what a deck replaces. */
const DECK_ROUTES = ['/', '/resources', '/contact'];

const ConditionalFooter: React.FC = () => {
  const location = useLocation();
  if (isImmersive(location.pathname)) return null;
  if (DECK_ROUTES.includes(normalizePath(location.pathname))) return null;
  return <Footer />;
};

/* The reading line and the button back to the top, for pages that scroll. */
const ConditionalReadingAids: React.FC = () => {
  const { pathname } = useLocation();
  if (isImmersive(pathname) || DECK_ROUTES.includes(normalizePath(pathname))) return null;
  return <ReadingAids />;
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
    // The prerender signal is sent by <SEO> once the head is complete.
  }, [pathname]);
  return null;
};

/** Longest we wait for Helmet to swap <title> before counting anyway. */
const TITLE_SETTLE_MS = 2000;

/**
 * GA counts the landing page itself via `send_page_view`; everything after it
 * is a client-side navigation that never reaches the server, so without this
 * the whole site reads as one pageview per session. The landing path is the
 * one GA already has, so it is held back rather than re-sent.
 */
const RouteAnalytics = () => {
  const { pathname } = useLocation();
  // Holds the last path GA has been told about, rather than a render count.
  // StrictMode runs this effect twice on mount, and a counter reads the second
  // run as a navigation — which double-counts the landing page, the one path
  // GA already has from send_page_view. Comparing paths is correct under both.
  const lastSent = React.useRef<string | null>(null);
  useEffect(() => {
    if (lastSent.current === null) {
      lastSent.current = pathname;
      // Already counted by GA; recorded here so our own funnel has a top.
      trackLandingView(pathname);
      return;
    }
    if (lastSent.current === pathname) return; // an effect re-run, not a move
    lastSent.current = pathname;

    // Helmet rewrites <title> a beat after the route commits, and this effect
    // runs before it — so sending now files the new path under the PREVIOUS
    // page's title, in every report, invisibly. Wait for the title to actually
    // change; the deadline covers two routes that legitimately share one.
    const before = document.title;
    const started = performance.now();
    let raf = 0;
    const send = () => {
      if (document.title !== before || performance.now() - started > TITLE_SETTLE_MS) {
        trackPageView(pathname);
        return;
      }
      raf = requestAnimationFrame(send);
    };
    raf = requestAnimationFrame(send);
    return () => cancelAnimationFrame(raf); // a fast second navigation wins
  }, [pathname]);
  return null;
};

/* The particle field, on every public page. It stays mounted across routes,
   and opening another page sends it into a burst. Left off the hidden tools
   and the lesson player, which are working screens. */
const SiteParticles: React.FC = () => {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    warp(1);
  }, [pathname]);
  if (isImmersive(pathname) || pathname.startsWith('/e-courses/learn')) return null;
  return <ParticleField />;
};

/* The page on show. A pull to refresh redraws it from the start: its form
   fields are emptied, its slides go back to the first, its data is asked for
   again. The bars around it stay as they are. */
const PageOnShow: React.FC = () => {
  const [turn, setTurn] = useState(0);
  useEffect(() => onRefresh(() => setTurn((t) => t + 1)), []);
  return <AnimatedRoutes key={turn} />;
};

const GitHubPagesRedirect: React.FC = () => {
  const navigate = useNavigate();
  useEffect(() => {
    const search = window.location.search;
    const hash = window.location.hash;
    if (search.startsWith('?/')) {
      const redirectPath = '/' + search.slice(2).replace(/~and~/g, '&');
      window.history.replaceState({}, '', redirectPath + (hash || ''));
      navigate(redirectPath + (hash || ''), { replace: true });
    }
  }, [navigate]);
  return null;
};

const App: React.FC = () => {
  useEffect(() => {
    const hostname = window.location.hostname;
    const canonicalDomain = 'preqal.org';
    const isIPAddress = /^(\d{1,3}\.){3}\d{1,3}$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/.test(hostname);
    if (isIPAddress && hostname !== canonicalDomain) {
      window.location.replace(`https://${canonicalDomain}${window.location.pathname + window.location.search + window.location.hash}`);
      return;
    }
    if (hostname !== canonicalDomain && hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname.includes('preqal.org')) {
      window.location.replace(`https://${canonicalDomain}${window.location.pathname + window.location.search + window.location.hash}`);
    }
  }, []);

  // GA only loads if the visitor previously opted in (see CookieConsent)
  useEffect(() => { initGA(); }, []);

  useEffect(() => {
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      if (args[0] && typeof args[0] === 'string' && args[0].includes('NavigationPreloadManager')) return;
      originalWarn.apply(console, args);
    };
    return () => { console.warn = originalWarn; };
  }, []);

  return (
    <HelmetProvider>
      <Router>
        <WhatsAppProvider>
        <LogoIntroProvider>
        <GitHubPagesRedirect />
        <ScrollToTop />
        <RouteAnalytics />
        <RouteSwipe />

        {/* Clean neumorphic background */}
        <div className="fixed inset-0 z-[-1] bg-[#e0e5ec] pointer-events-none" />
        {/* Dark dust on that ground, behind every page. */}
        <SiteParticles />

        {/* Below md the bottom bar is fixed over the page, so the shell reserves
            its height; from md up the top bar is the only chrome. */}
        <div className="flex flex-col min-h-screen text-slate-800 font-sans selection:bg-amber-500/30 pb-[var(--chrome-bottom)] md:pb-0">
          {/* The first Tab stop on every page. Five stops of chrome sit before
              the content otherwise; this one jumps straight to it. */}
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900 focus:font-semibold focus:shadow-lg"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('main')?.focus({ preventScroll: true });
            }}
          >
            Skip to content
          </a>
          <ConditionalNavbar />
          <main id="main" tabIndex={-1} className="flex-grow pt-[var(--chrome-top)] overflow-hidden">
            <PageOnShow />
          </main>
          <ConditionalFooter />
        </div>
        <ConditionalBottomNav />
        <ConditionalReadingAids />
        <CookieConsent />
        <PullToRefresh />
        {/* The grey-then-colour sweep on every slide and page change. */}
        <ColourRipple />
        </LogoIntroProvider>
        </WhatsAppProvider>
      </Router>
    </HelmetProvider>
  );
};

export default App;

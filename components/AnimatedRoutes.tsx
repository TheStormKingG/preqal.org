import React, { useState, useEffect, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate, type Location } from 'react-router-dom';
import Home from '../pages/Home';
import { normalizePath } from '../lib/paths';
import { lazyPage } from '../lib/staleBuild';
import PageLoadBoundary from './PageLoadBoundary';
import PageLoading from './PageLoading';
import { greyForPageMove, pageArrived } from './ColourRipple';

// Route-level code splitting: only Home ships in the main bundle (it's the LCP page).
// Every other page loads its own chunk on demand — no visual or behavioural change.
// lazyPage reloads once if a tab from before a release asks for a file that
// release renamed (lib/staleBuild.ts); PageLoadBoundary catches anything left.
const Resources = lazyPage(() => import('../pages/Resources'));
const ServiceLanding = lazyPage(() => import('../pages/ServiceLanding'));
const ServicesIndex = lazyPage(() => import('../pages/ServiceLanding').then(m => ({ default: m.ServicesIndex })));
const GuideArticle = lazyPage(() => import('../pages/GuideArticle'));
const GuidesIndex = lazyPage(() => import('../pages/GuideArticle').then(m => ({ default: m.GuidesIndex })));
const ContactUs = lazyPage(() => import('../pages/ContactUs'));
const PreqalNotPrequel = lazyPage(() => import('../pages/PreqalNotPrequel'));
const SEOHealth = lazyPage(() => import('../pages/SEOHealth'));
const MDST = lazyPage(() => import('../pages/MDST'));
const PrivacyPolicy = lazyPage(() => import('../pages/PrivacyPolicy'));
const TermsOfService = lazyPage(() => import('../pages/TermsOfService'));
const BusinessGrowthAssessment = lazyPage(() => import('../pages/BusinessGrowthAssessment'));
const BlogIndex = lazyPage(() => import('../pages/BlogIndex'));
const BlogArticle = lazyPage(() => import('../pages/BlogArticle'));
const NotFound = lazyPage(() => import('../pages/NotFound'));
const AcePodcast = lazyPage(() => import('../pages/AcePodcast'));

export const routeOrder = [
  '/',
  '/blog',
  '/resources',
  '/contact',
  '/business-growth-assessment',
  '/preqal-not-prequel',
  '/privacy-policy',
  '/terms-of-service',
];

/* Sits beside the routes inside Suspense, so it reports only once the page's
   own file has loaded and the page is really on the screen. */
const PageArrived: React.FC<{ at: Location }> = ({ at }) => {
  useEffect(() => { pageArrived(); }, [at]);
  return null;
};

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [transitionStage, setTransitionStage] = useState<'enter' | 'exit'>('enter');

  // Derive direction at render time from the two locations — no separate state needed
  const fromIndex = routeOrder.indexOf(normalizePath(displayLocation.pathname));
  const toIndex = routeOrder.indexOf(normalizePath(location.pathname));
  const direction: 'forward' | 'backward' = toIndex >= fromIndex ? 'forward' : 'backward';

  useEffect(() => {
    if (location.pathname !== displayLocation.pathname) {
      greyForPageMove();
      const raf = requestAnimationFrame(() => setTransitionStage('exit'));
      return () => cancelAnimationFrame(raf);
    }
  }, [location, displayLocation]);

  useEffect(() => {
    if (transitionStage === 'exit') {
      const timeout = setTimeout(() => {
        setDisplayLocation(location);
        setTransitionStage('enter');
      }, 300);
      return () => clearTimeout(timeout);
    }
  }, [transitionStage, location]);

  const getAnimationClass = () => {
    if (transitionStage === 'exit') {
      return direction === 'forward' ? 'slide-out-left' : 'slide-out-right';
    }
    return direction === 'forward' ? 'slide-in-right' : 'slide-in-left';
  };

  return (
    <div className={`page-transition ${getAnimationClass()}`}>
      <PageLoadBoundary resetKey={displayLocation.pathname}>
      <Suspense fallback={<PageLoading />}>
      <Routes location={displayLocation}>
        <Route path="/"                           element={<Home />} />
        {/* SEO landing pages — one per productized service */}
        <Route path="/services"                   element={<ServicesIndex />} />
        <Route path="/services/:slug"             element={<ServiceLanding />} />
        {/* Cornerstone guides */}
        <Route path="/guides"                     element={<GuidesIndex />} />
        <Route path="/guides/:slug"               element={<GuideArticle />} />
        <Route path="/blog"                       element={<BlogIndex />} />
        <Route path="/blog/:slug"                 element={<BlogArticle />} />
        <Route path="/case-studies"               element={<Navigate to="/" replace />} />
        <Route path="/resources"                  element={<Resources />} />
        <Route path="/templates"                  element={<Navigate to="/resources" replace />} />
        {/* E-Course retired 2026-09-01 — keep inbound links working */}
        <Route path="/e-courses"                  element={<Navigate to="/" replace />} />
        <Route path="/e-courses/register"         element={<Navigate to="/" replace />} />
        <Route path="/e-courses/learn"            element={<Navigate to="/" replace />} />
        {/* Certificate verification — hidden from nav, accessible via PDF link */}
        <Route path="/verify"                     element={<Navigate to="/" replace />} />
        <Route path="/verify/:certKey"            element={<Navigate to="/" replace />} />
        {/* About merged into Contact */}
        <Route path="/about"                      element={<Navigate to="/contact" replace />} />
        {/* Booking retired 2026-07-04 — contact is via WhatsApp popup */}
        <Route path="/book"                       element={<Navigate to="/" replace />} />
        <Route path="/contact"                    element={<ContactUs />} />
        <Route path="/business-growth-assessment" element={<BusinessGrowthAssessment />} />
        {/* Redirect old slug to new one */}
        <Route path="/quote-classifier"           element={<Navigate to="/business-growth-assessment" replace />} />
        <Route path="/preqal-not-prequel"         element={<PreqalNotPrequel />} />
        {/* ACE Podcast — episodes play through Facebook's embedded player */}
        <Route path="/ace"                        element={<AcePodcast />} />
        <Route path="/podcast"                    element={<Navigate to="/ace/" replace />} />
        <Route path="/privacy-policy"             element={<PrivacyPolicy />} />
        <Route path="/terms-of-service"           element={<TermsOfService />} />
        {/* Hidden tool route - not in navigation */}
        <Route path="/tools/mdst"                 element={<MDST />} />
        {import.meta.env.DEV && <Route path="/seo-health" element={<SEOHealth />} />}
        {/* Catch-all, kept last for readability. React Router v6 ranks routes
            by specificity rather than declaration order, so a splat loses to
            any static path wherever it sits — but a reader should not have to
            know that to be sure /tools/mdst still resolves. */}
        <Route path="*"                           element={<NotFound />} />
      </Routes>
      <PageArrived at={displayLocation} />
      </Suspense>
      </PageLoadBoundary>
    </div>
  );
};

export default AnimatedRoutes;

import React from 'react';
import { useLocation } from 'react-router-dom';
import { normalizePath } from '../lib/paths';
import LiquidNav from './LiquidNav';

/* The phone's primary navigation. With a handful of destinations a bottom bar
   beats a menu behind a button: every route is one thumb-reach away and always
   visible, so nothing has to be opened to find out where the site goes. */

/* One list, one look. The top bar renders these same items from md up, so the
   two never drift apart. */
export const NAV_ITEMS = [
  { name: 'Home', path: '/' },
  { name: 'Journal', path: '/blog' },
  { name: 'Templates', path: '/resources' },
  { name: 'Contact', path: '/contact' },
];

/* Derived from NAV_ITEMS, never written out again. RouteSwipe walks this list
   for left/right and swipe navigation, and when it was a separate literal it
   silently lost /blog — the Journal rendered in both bars and was skipped by
   every swipe and arrow press. The comment above NAV_ITEMS already promised
   one list; this makes that true rather than aspirational. */
export const BOTTOM_NAV_ROUTES = NAV_ITEMS.map((i) => i.path);

/* Both bars share one control, LiquidNav: an amber blob marks where you are
   and pours across to the next page, and a wavy line draws under a label on
   hover. The label styling is re-exported so older imports keep working. */
export { navLinkClass } from './LiquidNav';

const BottomNav: React.FC = () => {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-[#e0e5ec]/95 backdrop-blur-xl shadow-[0_-4px_10px_#a3b1c6]"
      /* Sits above the home indicator on phones that have one. */
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* h-12 cells keep each tap target at the 48px minimum. */}
      <LiquidNav items={NAV_ITEMS} current={normalizePath(pathname)} variant="bottom" className="flex items-stretch justify-around px-2" />
    </nav>
  );
};

export default BottomNav;

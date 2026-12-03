import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getAnalyticsConsent, setAnalyticsConsent } from '../src/analytics/ga';
import { href } from '../lib/paths';

/**
 * GDPR/ePrivacy cookie-consent banner.
 * Google Analytics only loads after explicit opt-in; declining stores the
 * choice and never loads GA. Essential functionality never depends on this.
 */
const CookieConsent: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show only when no choice has been recorded yet
    const t = setTimeout(() => setVisible(getAnalyticsConsent() === null), 1200);
    return () => clearTimeout(t);
  }, []);

  const choose = (value: 'granted' | 'denied') => {
    setAnalyticsConsent(value);
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Cookie consent"
          /* Phone: a thin bar pinned to the bottom edge, one line of words and
             two small buttons, so the first screen stays the page's and not
             the banner's (the old card covered the lower third at 390px).
             From sm up: the original floating card. */
          className="fixed bottom-0 left-0 right-0 z-[150] px-3 py-2.5 flex items-center gap-2.5 sm:bottom-6 sm:left-auto sm:right-6 sm:max-w-sm sm:rounded-2xl sm:p-5 sm:block shadow-[0_-4px_16px_rgba(15,23,42,0.15)] sm:shadow-[10px_12px_30px_rgba(15,23,42,0.25),-6px_-6px_18px_rgba(255,255,255,0.8)] sm:border-[1.5px] sm:border-white/90"
          style={{ background: '#e0e5ec' }}
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        >
          <p className="hidden sm:block text-sm font-bold text-slate-900 mb-1.5">Cookies — your choice</p>
          <p className="hidden sm:block text-xs text-slate-500 leading-relaxed mb-4">
            We'd like to use Google Analytics to understand how visitors use this site.
            No analytics run unless you say yes. See our{' '}
            <Link to={href('/privacy-policy')} className="text-amber-600 font-semibold hover:text-amber-900 underline">
              Privacy Policy
            </Link>.
          </p>
          <p className="sm:hidden flex-1 min-w-0 text-xs text-slate-600 leading-snug">
            Analytics only if you say yes.{' '}
            <Link to={href('/privacy-policy')} className="text-amber-600 font-semibold underline">
              Privacy
            </Link>
          </p>
          <div className="flex gap-2 sm:gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => choose('granted')}
              className="px-3 py-1.5 sm:flex-1 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl text-slate-900 text-xs sm:text-sm font-bold"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '3px 3px 10px rgba(217,119,6,0.35)' }}
            >
              <span className="sm:hidden">Accept</span>
              <span className="hidden sm:inline">Accept analytics</span>
            </button>
            <button
              type="button"
              onClick={() => choose('denied')}
              className="px-3 py-1.5 sm:flex-1 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl text-slate-600 text-xs sm:text-sm font-semibold"
              style={{ background: '#e0e5ec', boxShadow: '3px 3px 8px #a3b1c6, -3px -3px 8px #ffffff' }}
            >
              Decline
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;

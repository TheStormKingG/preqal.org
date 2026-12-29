import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getAnalyticsConsent, setAnalyticsConsent } from '../src/analytics/ga';
import { href } from '../lib/paths';
import { liftButton } from './ui/lift';

/**
 * GDPR/ePrivacy cookie-consent banner.
 * Google Analytics only loads after explicit opt-in; declining stores the
 * choice and never loads GA. Essential functionality never depends on this.
 * Metricool's visit counter (index.html) runs for every visitor, and the
 * banner text says so; it is not behind this choice.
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
          /* A thin bar pinned to the bottom edge at every width. Phone: one
             short line and two small buttons. From sm up the same bar with the
             full sentence. It used to be a floating card on desktop, and on a
             first visit that card sat over the phase cards' buttons. */
          className="fixed bottom-0 left-0 right-0 z-[150] print:hidden px-3 py-2 sm:px-6 sm:py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.15)]"
          style={{ background: '#e0e5ec' }}
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        >
          <div className="max-w-6xl mx-auto flex items-center gap-2.5 sm:gap-6">
            <p className="hidden sm:block flex-1 min-w-0 text-sm text-slate-600 leading-snug">
              Metricool counts every visit to this site, with a small cookie, so we
              can see which pages people read. Google Analytics runs only if you say
              yes. See our{' '}
              <Link to={href('/privacy-policy')} className="text-amber-600 font-semibold hover:text-amber-900 underline">
                Privacy Policy
              </Link>.
            </p>
            {/* The site's phone rule for <p> (index.css) adds a 1rem bottom gap
                and looser lines, and it outranks plain utilities. Hence the "!". */}
            <p className="sm:hidden flex-1 min-w-0 text-xs text-slate-600 leading-snug! mb-0!">
              We count visits. Google Analytics only if you say yes.{' '}
              <Link to={href('/privacy-policy')} className="text-amber-600 font-semibold underline hover:text-amber-900">
                Privacy
              </Link>
            </p>
            <div className="flex gap-2 sm:gap-2.5 flex-shrink-0">
              <motion.button
                {...liftButton}
                type="button"
                onClick={() => choose('granted')}
                className="tap min-h-11 sm:min-h-0 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-slate-900 text-xs sm:text-sm font-bold"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '3px 3px 10px rgba(217,119,6,0.35)' }}
              >
                <span className="sm:hidden">Accept</span>
                <span className="hidden sm:inline">Accept analytics</span>
              </motion.button>
              <motion.button
                {...liftButton}
                type="button"
                onClick={() => choose('denied')}
                className="tap min-h-11 sm:min-h-0 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-slate-600 hover:text-slate-900 text-xs sm:text-sm font-semibold"
                style={{ background: '#e0e5ec', boxShadow: '3px 3px 8px #a3b1c6, -3px -3px 8px #ffffff' }}
              >
                Decline
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;

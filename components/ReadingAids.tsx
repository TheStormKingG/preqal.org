import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { normalizePath } from '../lib/paths';
import { getAnalyticsConsent } from '../src/analytics/ga';

/* For the pages that scroll. The slide pages show where you are in their own
   way, and their footer carries a "Back to top".

   - A thin amber line under the top bar, on the pages people read through:
     how far down the article they are.
   - A button back to the top. It comes when they are well down a long page
     and start to scroll up, so it is never over the words while they read,
     and it leaves when the footer, which has its own, is on the screen. */

const READS = /^\/(blog|guides)\/[^/]+$|^\/(privacy-policy|terms-of-service)$/;

/** Up to the top of the page, and the Tab key with it. */
const toTop = (jump: boolean) => {
  window.scrollTo({ top: 0, behavior: jump ? 'auto' : 'smooth' });
  document.getElementById('main')?.focus({ preventScroll: true });
};

const ReadingAids: React.FC = () => {
  const { pathname } = useLocation();
  const reads = READS.test(normalizePath(pathname));
  const still = !!useReducedMotion();
  const line = useRef<HTMLDivElement>(null);
  const [far, setFar] = useState(false);

  useEffect(() => {
    let raf = 0;
    let was = window.scrollY;
    let shown = false;
    const measure = () => {
      raf = 0;
      const seen = window.innerHeight;
      const all = document.documentElement.scrollHeight;
      const y = window.scrollY;
      const foot = document.querySelector('footer')?.getBoundingClientRect();
      if (y < was - 4) shown = true;
      else if (y > was + 4) shown = false;
      if (Math.abs(y - was) > 4) was = y;
      setFar(shown && y > seen * 1.5 && !(foot && foot.bottom - 200 < seen));
      if (!line.current) return;
      // Full at the end of the article, not at the end of the footer under it.
      const article = document.querySelector('#main article');
      const end = article ? article.getBoundingClientRect().bottom + window.scrollY : all;
      const p = Math.min(1, Math.max(0, window.scrollY / Math.max(1, end - seen)));
      line.current.style.transform = `scaleX(${p.toFixed(4)})`;
    };
    const ask = () => { raf ||= requestAnimationFrame(measure); };
    ask();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
    };
  }, [pathname]);

  return (
    <>
      {reads && (
        <div
          ref={line}
          aria-hidden="true"
          data-read-line
          className="pointer-events-none fixed inset-x-0 top-[var(--chrome-top)] z-[51] h-[3px] origin-left print:hidden"
          style={{ background: 'linear-gradient(90deg, #f59e0b, #d97706)', transform: 'scaleX(0)' }}
        />
      )}
      <AnimatePresence>
        {far && (
          <motion.button
            type="button"
            aria-label="Back to top"
            title="Back to top"
            onClick={() => toTop(still)}
            initial={{ opacity: 0, y: still ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: still ? 0 : 12 }}
            whileHover={still ? undefined : { scale: 1.06, y: -2 }} whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 340, damping: 24 }}
            /* Clear of the tab bar on a phone, and of the cookie notice while
               that is still waiting for an answer. */
            className={`fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full text-amber-600 hover:text-amber-900 md:right-6 print:hidden ${
              getAnalyticsConsent() === null ? 'bottom-20 md:bottom-24' : 'bottom-[calc(var(--chrome-bottom)+1rem)] md:bottom-6'
            }`}
            style={{ background: '#e0e5ec', boxShadow: '4px 4px 12px rgba(120,135,160,0.65), -3px -3px 10px rgba(255,255,255,0.9)', border: '1.5px solid rgba(245,158,11,0.35)' }}
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
};

export default ReadingAids;

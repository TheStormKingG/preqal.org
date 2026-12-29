import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { trackEvent } from '../src/analytics/ga';
import { isMissingFileError, reloadForNewRelease } from '../lib/staleBuild';

/* The search button in the top bar, on every page and at every width. The
   panel and the words it looks through are a file of their own, fetched the
   first time somebody reaches for the button, so no page is slower for it.

   On a phone it is also the way to the pages the four tabs leave out: the
   services, the guides and the assessment. */
type PanelType = React.FC<{ onClose: () => void }>;
let ready: PanelType | null = null;
const load = async (): Promise<PanelType> => (ready ??= (await import('./SearchPanel')).default);
const warm = () => void load().catch(() => {}); // the click itself reports a failure

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
};

const SAY_MS = 5000;

const SiteSearch: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [Panel, setPanel] = useState<PanelType | null>(null);
  const [failed, setFailed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const show = useCallback((from: string) => {
    setFailed(false);
    trackEvent('search_open', { source: from });
    if (ready) { setPanel(() => ready); return; } // at once, or an iPhone keeps its keyboard down
    load()
      .then((p) => setPanel(() => p))
      .catch((err: unknown) => {
        if (isMissingFileError(err) && navigator.onLine && reloadForNewRelease()) return;
        setFailed(true);
      });
  }, []);
  const close = useCallback(() => {
    setPanel(null);
    button.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!failed) return;
    const t = window.setTimeout(() => setFailed(false), SAY_MS);
    return () => window.clearTimeout(t);
  }, [failed]);

  /* "/" opens it, as on most sites with a search, and so does Ctrl or Cmd K. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      if (!k && (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || typing(e.target))) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return; // one box at a time
      e.preventDefault();
      show('keyboard');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show]);

  return (
    <div className={`relative print:hidden ${className}`}>
      <button
        ref={button}
        type="button"
        aria-label="Search the site"
        aria-haspopup="dialog"
        onClick={() => show('button')}
        onPointerEnter={warm}
        onFocus={warm}
        className="flex h-12 w-11 items-center justify-center rounded-full text-slate-500 hover:text-amber-600 transition-colors"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
      </button>
      <p
        role="status"
        className={failed
          ? 'absolute right-0 top-full mt-2 w-max max-w-[80vw] rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg'
          : 'sr-only'}
      >
        {failed ? 'Search did not load. Check your connection and try again.' : ''}
      </p>
      {Panel && <Panel onClose={close} />}
    </div>
  );
};

export default SiteSearch;

import { lazy, type ComponentType } from 'react';

/* ─── Old tabs after a new release ───
   Every release renames the files each page is built into. A tab opened
   before a release still knows only the old names, and when it opens another
   page it asks for a file that is no longer there. Without help, that page
   fails to load and the whole screen goes blank (seen 9 Dec 2026, after a day
   of releases).

   The fix is to reload once: the fresh copy of the site knows the new names.
   A short-lived note in sessionStorage stops it reloading in a loop if the
   file really is missing; then the error boundary shows a plain message with
   a reload button instead of a blank screen. */

const KEY = 'preqal-stale-reload';
const WINDOW_MS = 20_000;

/** True if this tab already reloaded for this reason in the last 20 seconds. */
function reloadedRecently(): boolean {
  try {
    const at = Number(sessionStorage.getItem(KEY) || 0);
    return Date.now() - at < WINDOW_MS;
  } catch {
    return false;
  }
}

/** Reload the page once to pick up the newest release. Returns false if it already tried. */
export function reloadForNewRelease(): boolean {
  if (typeof window === 'undefined' || reloadedRecently()) return false;
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage unavailable: reload anyway, once per page view */
  }
  window.location.reload();
  return true;
}

/** True when an error is a page file that could not be fetched. */
export function isMissingFileError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Unable to preload CSS/i.test(
    msg,
  );
}

/**
 * React.lazy for page files, with the reload above. If the file is missing
 * the page reloads; the import then never resolves, so nothing flashes while
 * the browser starts over.
 */
export function lazyPage<T extends ComponentType<never>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((err: unknown) => {
      if (isMissingFileError(err) && reloadForNewRelease()) {
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }),
  );
}

/** Vite's own signal for a file it failed to preload: same treatment. */
export function watchForStaleBuild() {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewRelease()) event.preventDefault();
  });
}

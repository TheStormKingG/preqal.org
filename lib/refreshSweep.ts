/* ─── Color line ───
   The second half of a pull to refresh (components/PullToRefresh.tsx). A panel
   over the whole screen greys what is behind it. While the finger pulls, the
   grey deepens. On release the panel slides down off the screen, so its top
   edge is a line with colour above it and grey below.

   Nobody knows how long a reload will take, so the line never claims to. It
   sets off briskly, slows the longer it waits without ever stopping, and only
   covers the last stretch once the page is ready.

   The slide is a compositor animation: it keeps moving while the page behind
   it is being redrawn. ──────────────────────────────────────────────────── */

const LONGEST_MS = 20_000; // the wait the line is paced for
const FINISH_PACE_MS = 950; // time the finish would take over a full screen
const FINISH_MIN_MS = 260;

/** How far down the screen the line is, 0 to 1, after waiting `ms`. */
export const linePosition = (ms: number) => 0.84 * (1 - Math.exp(-ms / 1100)) + 0.12 * (1 - Math.exp(-ms / 9000));

/** The wait after which the line would have been at `at`, to carry on from there. */
export const waitFor = (at: number) => {
  let lo = 0;
  let hi = LONGEST_MS;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (linePosition(mid) < at) lo = mid;
    else hi = mid;
  }
  return lo;
};

/** The same path, but only ever resting on whole screen dots. The line can be a
    single dot thick, and between two dots it would be drawn as two half-strength
    ones: crawling along, it would pulse. */
export const wholeDots = (path: { offset: number; y: number }[], perPixel: number) => {
  const dots = path.map((p) => ({ offset: p.offset, dot: Math.round(p.y * perPixel) }));
  const kept = dots.filter((p, i) => i === 0 || i === dots.length - 1 || p.dot !== dots[i - 1].dot);
  return kept.map((p, i) => ({
    offset: p.offset,
    y: p.dot / perPixel,
    easing: `steps(${Math.max(1, (kept[i + 1]?.dot ?? p.dot) - p.dot)})`,
  }));
};

export interface Sweep {
  /** Grey the screen by this much, 0 to 1, with no line. */
  tint: (amount: number) => void;
  /** Full grey, and the line sets off from `at` (0 the top, 1 the bottom). */
  start: (at?: number) => void;
  /** Where the line is now, 0 to 1. */
  at: () => number;
  /** The page is ready: run to the bottom. */
  finish: () => Promise<void>;
  /** Called off: colour comes back everywhere at once, wherever the line was. */
  clear: () => Promise<void>;
  stop: () => void;
}

export function createSweep(panel: HTMLElement): Sweep {
  let moving: Animation | null = null;
  const line = panel.firstElementChild as HTMLElement | null;

  const tint = (amount: number) => {
    const filter = amount > 0.004 ? `grayscale(${amount.toFixed(3)})` : 'none';
    panel.style.backdropFilter = filter;
    panel.style.setProperty('-webkit-backdrop-filter', filter);
    panel.style.display = amount > 0.004 ? 'block' : 'none';
  };
  const stop = () => {
    moving?.cancel();
    moving = null;
    panel.style.transform = '';
    panel.style.opacity = '';
    if (line) line.style.opacity = '0';
    tint(0);
  };
  const at = () => {
    const height = panel.offsetHeight || window.innerHeight;
    const m = getComputedStyle(panel).transform.match(/matrix\(([^)]+)\)/);
    return m ? Math.min(1, Math.max(0, parseFloat(m[1].split(',')[5]) / height)) : 0;
  };
  /* An animation that is called off half way never finishes; its promise says so by rejecting. */
  const done = (a: Animation) => a.finished.then(() => { if (moving === a) stop(); }, () => {});

  return {
    tint,
    stop,
    at,
    start: (from = 0) => {
      moving?.cancel();
      tint(1);
      if (line) line.style.opacity = '1';
      const begin = waitFor(from);
      // Closer together early on, where the line changes speed the most.
      const steps = Array.from({ length: 41 }, (_, i) => (i / 40) ** 2.4);
      const stops = wholeDots(
        steps.map((s) => ({ offset: s, y: linePosition(begin + s * LONGEST_MS) * (panel.offsetHeight || window.innerHeight) })),
        window.devicePixelRatio || 1,
      );
      moving = panel.animate(
        stops.map((s) => ({ offset: s.offset, transform: `translateY(${s.y.toFixed(4)}px)`, easing: s.easing })),
        { duration: LONGEST_MS, fill: 'forwards' },
      );
    },
    finish: () => {
      const from = at();
      panel.style.transform = `translateY(${(from * 100).toFixed(3)}%)`;
      moving?.cancel();
      const run = panel.animate(
        [{ transform: `translateY(${(from * 100).toFixed(3)}%)` }, { transform: 'translateY(100%)' }],
        { duration: Math.max(FINISH_MIN_MS, FINISH_PACE_MS * (1 - from)), easing: 'cubic-bezier(0.35, 0.3, 0.6, 1)', fill: 'forwards' },
      );
      moving = run;
      return done(run);
    },
    clear: () => {
      if (!moving) { stop(); return Promise.resolve(); }
      // Hold the line where it is while the grey goes.
      panel.style.transform = `translateY(${(at() * 100).toFixed(3)}%)`;
      moving.cancel();
      const run = panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      moving = run;
      return done(run);
    },
  };
}

/* ─── A fresh copy ───
   Reloading in the ordinary way blanks the page partway and gives no sign of
   when it will be done. So the page's own address is asked for again first,
   behind the line. If the site is the same release, the page is redrawn from
   the start where it stands. If a newer one is out, its files are fetched too,
   and only then does the browser really reload, with little left to wait for. */

const FILES = 'script[type="module"][src], link[rel="stylesheet"][href]';
const filesOf = (doc: Document) =>
  Array.from(doc.querySelectorAll(FILES))
    .map((el) => new URL(el.getAttribute('src') ?? el.getAttribute('href') ?? '', window.location.href))
    .filter((url) => url.origin === window.location.origin && /\/assets\//.test(url.pathname))
    .map((url) => url.href)
    .sort();

/** 'same' or 'newer', or it rejects if the site could not be reached. */
export async function fetchFreshCopy(signal: AbortSignal): Promise<'same' | 'newer'> {
  const answer = await fetch(window.location.href.split('#')[0], { cache: 'no-cache', signal });
  // An address with no page of its own is served the site's 404 page, as it was before.
  if (!answer.ok && answer.status !== 404) throw new Error(`refresh: ${answer.status}`);
  const files = filesOf(new DOMParser().parseFromString(await answer.text(), 'text/html'));
  const running = filesOf(document);
  if (!files.length || files.every((f) => running.includes(f))) return 'same';
  await Promise.all(files.map(async (f) => { await (await fetch(f, { signal })).arrayBuffer(); }));
  return 'newer';
}

/* ─── The page as it was ───
   A real reload shows the new page in pieces: its text in the wrong font, its
   pictures missing, its content not there until its own file has run. So a
   still copy of the page being left goes across with the line, and covers the
   new one until that is whole (the script in index.html puts it up before anything is drawn). */

/** Kept in sessionStorage for the page about to load. */
export const LEFT_KEY = 'preqal-pulled';
const COPY_LIMIT = 1_500_000; // characters; more than any page here, well inside what a browser keeps

const inView = (el: Element) => {
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.top < window.innerHeight && box.bottom > 0;
};

interface Packed { fonts: [weight: string, file: string][]; star: string; pictures: Map<HTMLImageElement, string> }

const DROP = '[data-pull-drop]';
const turning = (ring: Element | null | undefined) => ring?.getAnimations?.()[0];

async function asText(url: string) {
  const bytes = new Uint8Array(await (await fetch(url, { cache: 'force-cache' })).arrayBuffer());
  let text = '';
  bytes.forEach((b) => { text += String.fromCharCode(b); });
  return btoa(text);
}

/** The type and the pictures on screen, as text, so the copy needs nothing from the network. */
export async function packPage(): Promise<Packed> {
  const pictures = new Map<HTMLImageElement, string>();
  document.querySelectorAll<HTMLImageElement>('#root img').forEach((img) => {
    if (!img.complete || !img.naturalWidth || !inView(img)) return;
    try {
      const box = img.getBoundingClientRect();
      const scale = Math.min(1, (Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight)) * Math.min(window.devicePixelRatio, 2));
      const sheet = document.createElement('canvas');
      sheet.width = Math.max(1, Math.round(img.naturalWidth * scale));
      sheet.height = Math.max(1, Math.round(img.naturalHeight * scale));
      sheet.getContext('2d')!.drawImage(img, 0, 0, sheet.width, sheet.height);
      // Small ones are logos and icons, which may be see-through.
      pictures.set(img, box.width * box.height < 20_000 ? sheet.toDataURL('image/png') : sheet.toDataURL('image/jpeg', 0.85));
    } catch { /* its own file will have to do */ }
  });
  const faces = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /\/assets\/rubik-latin-\d+[^/]*\.woff2$/.test(u));
  const fonts = await Promise.all(faces.map(async (url): Promise<[string, string]> => [/latin-(\d+)/.exec(url)![1], await asText(url)])).catch(() => []);
  const mark = document.querySelector(`${DROP} image`)?.getAttribute('href');
  const star = mark ? await asText(mark).then((t) => `data:image/png;base64,${t}`, () => '') : '';
  return { fonts, star, pictures };
}

export function leavePage(at: number, packed: Packed) {
  const root = document.getElementById('root')!;
  const copy = root.cloneNode(true) as HTMLElement;
  // Before anything is taken out of the copy, its pictures line up with the page's.
  const from = root.querySelectorAll('img');
  copy.querySelectorAll('img').forEach((img, i) => {
    img.loading = 'eager';
    img.decoding = 'sync';
    const picture = packed.pictures.get(from[i]);
    if (!picture) return;
    img.parentElement?.querySelectorAll(':scope > source').forEach((s) => s.remove());
    img.removeAttribute('srcset');
    img.src = picture;
  });
  // The star in its ring stays above the grey, so it travels on its own.
  const drop = copy.querySelector<HTMLElement>(DROP);
  if (drop) {
    drop.style.visibility = 'visible';
    if (packed.star) drop.querySelector('image')?.setAttribute('href', packed.star);
    const ring = drop.querySelector<SVGElement>('.pull-ring');
    ring?.classList.add('pull-turning');
    if (ring) ring.style.animationDelay = `-${Math.round(Number(turning(root.querySelector(`${DROP} .pull-ring`))?.currentTime ?? 0) % 800)}ms`;
  }
  const mark = drop?.outerHTML ?? '';
  copy.querySelectorAll('[data-pull-drop], [data-pull-grey], [data-left-page], script, noscript').forEach((el) => el.remove());
  const main = copy.querySelector('main');
  main?.removeAttribute('id'); // the new page's own is the one to find
  // Its swipe in from the side would play again.
  copy.querySelector('.page-transition')?.removeAttribute('class');
  const page = copy.innerHTML;
  try {
    sessionStorage.setItem(LEFT_KEY, JSON.stringify(page.length < COPY_LIMIT ? { at, fonts: packed.fonts, mark, page } : { at }));
  } catch {
    try { sessionStorage.setItem(LEFT_KEY, JSON.stringify({ at })); } catch { /* private mode: the page just opens closed */ }
  }
}

/** The new page is whole: take the copy down. */
export async function uncoverPage() {
  const copy = document.querySelector('[data-left-page]');
  if (!copy) return;
  // The parts that show themselves as they come into view have to have done so.
  const hidden = () => Array.from(document.querySelectorAll<HTMLElement>('#main [style*="opacity"]')).some((el) => el.style.opacity === '0' && inView(el) && el.getBoundingClientRect().top < window.innerHeight - 60);
  for (let i = 0; i < 20 && hidden(); i += 1) await new Promise((ok) => { window.setTimeout(ok, 50); });
  const star = new Image();
  star.src = document.querySelector(`#root ${DROP} image`)?.getAttribute('href') ?? '';
  const seen = Array.from(document.querySelectorAll<HTMLImageElement>('#main img')).filter(inView);
  await Promise.race([
    Promise.all([document.fonts.ready, ...[star, ...seen].map((img) => img.decode().catch(() => {}))]),
    new Promise((ok) => { window.setTimeout(ok, 1500); }),
  ]);
  // The new ring takes over where the old one had turned to.
  const old = document.querySelector('[data-left-mark]');
  const from = turning(old?.querySelector('.pull-ring'));
  const to = turning(document.querySelector(`#root ${DROP} .pull-ring`));
  if (from && to) to.currentTime = Number(from.currentTime) % 800;
  copy.remove();
  old?.remove();
}

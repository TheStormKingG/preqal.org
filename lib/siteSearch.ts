/* ─── Site search: the matching ───
   Runs in the visitor's browser over the site's own words. No outside service
   sees what is typed. The list of pages is built in components/SearchPanel.tsx;
   this file only decides what matches and in what order. */

export interface SearchDoc {
  /** What kind of page it is, shown beside the result: "Service", "Guide"… */
  kind: string;
  title: string;
  /** The line shown under the title when the match is not in the body. */
  summary: string;
  to: string;
  /** Extra words people may type that the page itself does not use. */
  keywords?: string;
  /** Everything else on the page, in reading order. */
  body?: string;
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  /** A line of the page's own words around the match, or its summary. */
  line: string;
}

/** Lower case, accents and ™ off, so "Export-Ready™" is found by "export ready". */
export const plain = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[™®]/g, '').replace(/[’']/g, '');

const wordsOf = (s: string): string[] => plain(s).split(/[^a-z0-9$]+/).filter(Boolean);

/* Words that say nothing about what is wanted. */
const SMALL = new Set(
  'a an and are at be can do does for from get how i in is it me my of on or our so that the this to us we what when where which who why will with you your'.split(' '),
);

/* Words people swap for one another. Any one of a set finds the rest. */
const SAME: string[][] = [
  ['cost', 'costs', 'price', 'prices', 'pricing', 'fee', 'fees'],
  ['loan', 'loans', 'bank', 'gdb'],
  ['template', 'templates', 'form', 'forms', 'download', 'downloads'],
  ['safety', 'osh', 'hse'],
  ['podcast', 'ace', 'episode', 'episodes'],
  ['blog', 'journal', 'article', 'articles'],
];

/** The words of a query worth looking for. */
export const queryWords = (query: string): string[] => {
  const all = wordsOf(query);
  const kept = all.filter((w) => !SMALL.has(w));
  return kept.length ? kept : all;
};

/** One letter out: added, missing, wrong, or two swapped ("hacap" for "haccp"). */
export const nearly = (a: string, b: string): boolean => {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return (
    x.slice(1) === y.slice(1) ||
    x.slice(1) === y ||
    x === y.slice(1) ||
    (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
};

const LINE = 130; // characters of the page shown under a result

/** The page's own words around the first match, cut at word edges. */
const lineAround = (body: string, words: string[]): string | null => {
  const found = words
    .map((w) => body.search(new RegExp(`(^|[^a-z0-9])${w.replace(/\$/g, "\\$")}`, 'i')))
    .filter((i) => i >= 0);
  if (!found.length) return null;
  const at = Math.min(...found);
  let from = Math.max(0, at - 40);
  if (from > 0) from = body.indexOf(' ', from) + 1 || from;
  let to = Math.min(body.length, from + LINE);
  if (to < body.length) to = body.lastIndexOf(' ', to);
  return `${from > 0 ? '… ' : ''}${body.slice(from, to).trim()}${to < body.length ? ' …' : ''}`;
};

const starts = (words: string[], w: string) => words.some((x) => x.startsWith(w));

const scoreOf = (doc: SearchDoc, words: string[], loose: boolean): { score: number; missed: number } => {
  const title = wordsOf(doc.title);
  const extra = wordsOf(`${doc.keywords ?? ''} ${doc.kind}`);
  const summary = wordsOf(doc.summary);
  const body = wordsOf(doc.body ?? '');
  let score = 0;
  let missed = 0;
  for (const w of words) {
    const same = SAME.find((set) => set.includes(w)) ?? [];
    if (title.includes(w)) score += 12;
    else if (starts(title, w)) score += 10;
    else if (starts(extra, w)) score += 7;
    else if (same.some((s) => title.includes(s) || extra.includes(s))) score += 6;
    else if (starts(summary, w)) score += 4;
    else if (starts(body, w)) score += 1 + Math.min(2, body.filter((x) => x.startsWith(w)).length / 5);
    else if (loose && w.length > 4 && [...title, ...extra].some((x) => nearly(w, x))) score += 5;
    else missed += 1;
  }
  return { score, missed };
};

/**
 * Best match first. Every word has to be on the page; if no page has them all,
 * a word one letter out counts, and then a page with only some of them.
 */
export const search = (docs: SearchDoc[], query: string, limit = 12): SearchHit[] => {
  const words = queryWords(query);
  if (!words.length) return [];
  for (const [loose, missable] of [[false, 0], [true, 0], [true, words.length - 1]] as const) {
    const hits = docs
      .map((doc) => ({ doc, ...scoreOf(doc, words, loose) }))
      .filter((h) => h.score > 0 && h.missed <= missable)
      .sort((a, b) => a.missed - b.missed || b.score - a.score);
    if (hits.length) {
      return hits.slice(0, limit).map(({ doc, score }) => {
        const inSummary = words.every((w) => starts(wordsOf(`${doc.title} ${doc.summary}`), w));
        return { doc, score, line: (!inSummary && lineAround(doc.body ?? '', words)) || doc.summary };
      });
    }
  }
  return [];
};

/** A line split into plain and matched parts, so the match can be marked. */
export const marked = (line: string, query: string): { text: string; hit: boolean }[] => {
  const typed = queryWords(query).filter((w) => w.length > 1);
  if (!typed.length) return [{ text: line, hit: false }];
  // The words that stand in for a typed one are marked too: "cost" for "price".
  const words = [...new Set(typed.flatMap((w) => [w, ...(SAME.find((set) => set.includes(w)) ?? [])]))];
  const re = new RegExp(`(^|[^a-z0-9])(${words.map((w) => w.replace(/\$/g, '\\$')).join('|')})[a-z0-9]*`, 'gi');
  const out: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (let m = re.exec(line); m; m = re.exec(line)) {
    const at = m.index + m[1].length; // the whole word, however little was typed
    if (at > last) out.push({ text: line.slice(last, at), hit: false });
    last = m.index + m[0].length;
    out.push({ text: line.slice(at, last), hit: true });
  }
  if (last < line.length) out.push({ text: line.slice(last), hit: false });
  return out;
};

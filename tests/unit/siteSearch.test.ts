import { describe, it, expect } from 'vitest';
import { marked, nearly, search, type SearchDoc } from '../../lib/siteSearch';

const DOCS: SearchDoc[] = [
  { kind: 'Guide', title: 'How to Get HACCP Certified in Guyana', summary: 'The seven steps, in plain words.', to: '/guides/haccp', body: 'A plan for a kitchen or a plant. The auditor checks the records.' },
  { kind: 'Service', title: 'Export-Ready™', summary: 'Sell your food abroad.', to: '/services/export-ready', keywords: 'price fee', body: 'HACCP or FSSC 22000 for food makers. GY$100,000 a month.' },
  { kind: 'Guide', title: 'What ISO 9001 costs in Guyana', summary: 'Every fee, line by line.', to: '/guides/cost', body: 'The certification body charges by the day.' },
  { kind: 'Page', title: 'Contact', summary: 'Send a message.', to: '/contact' },
];
const first = (q: string) => search(DOCS, q)[0]?.doc.to;

describe('site search', () => {
  it('puts a title match ahead of a body match', () => {
    expect(search(DOCS, 'haccp').map((h) => h.doc.to)).toEqual(['/guides/haccp', '/services/export-ready']);
  });
  it('ignores the small words of a question', () => {
    expect(first('how do I get haccp?')).toBe('/guides/haccp');
  });
  it('finds a page by a word people swap for the one it uses', () => {
    expect(first('iso price')).toBe('/guides/cost');
  });
  it('forgives one slip of the finger', () => {
    expect(first('hacpc')).toBe('/guides/haccp');
    expect(first('contcat')).toBe('/contact');
    expect(nearly('haccp', 'hacccp')).toBe(true);
    expect(nearly('haccp', 'happy')).toBe(false);
  });
  it('reads past the ™ and the hyphen', () => {
    expect(first('export ready')).toBe('/services/export-ready');
  });
  it('marks the whole word, and a word that stands in for the one typed', () => {
    const hits = (l: string, q: string) => marked(l, q).filter((p) => p.hit).map((p) => p.text);
    expect(hits('Priced by team size', 'price')).toEqual(['Priced']);
    expect(hits('What it costs', 'price')).toEqual(['costs']);
  });
  it('says nothing when nothing fits, and survives odd typing', () => {
    expect(search(DOCS, 'zebra')).toEqual([]);
    for (const q of ['', '   ', '$', '(', 'a+b*[', '\\']) expect(() => search(DOCS, q)).not.toThrow();
  });
  it("shows the page's own words around a match in the body", () => {
    expect(search(DOCS, 'auditor')[0].line).toContain('auditor checks the records');
  });
  it('marks the match and loses no letters', () => {
    const parts = marked('A plan for HACCP and more', 'haccp plan');
    expect(parts.map((p) => p.text).join('')).toBe('A plan for HACCP and more');
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['plan', 'HACCP']);
  });
});

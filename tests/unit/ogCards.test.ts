import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { routeMeta } from '../../scripts/route-meta.mjs';

/* The social share card. A link pasted into WhatsApp, LinkedIn or iMessage
   shows og:image, and each has its rules: WhatsApp drops to a small thumbnail
   over 300KB, LinkedIn will not render WebP, and all of them show the middle
   square of the picture in the compose box. The cards are committed JPGs drawn
   by scripts/generate-og-cards.py rather than built in CI — the build used to
   draw them with whatever font Ubuntu had — so they have to be in the repo. */

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const local = (url: string) => path.join(root, 'public', decodeURIComponent(new URL(url).pathname));

/* Every card URL the site hands out, wherever it hands it out. */
const referenced = new Set<string>(Object.values(routeMeta).map((m) => m.ogImage));
for (const file of ['seo/seo.ts', 'scripts/route-meta.mjs', 'index.html', 'components/SEO.tsx', 'seo/organizationSchema.ts']) {
  for (const m of read(file).matchAll(/https:\/\/preqal\.org\/og\/[a-z-]+\.[a-z]+|\$\{BASE_URL\}\/og\/[a-z-]+\.[a-z]+/g)) {
    referenced.add(m[0].replace('${BASE_URL}', 'https://preqal.org'));
  }
}

describe('the share cards', () => {
  it('every card the site references exists in a format the previews render', () => {
    expect(referenced.size).toBeGreaterThan(0);
    for (const url of referenced) {
      /* png for the ACE card, jpg for the ones that carry a photograph: a
         1200x630 photograph as png runs well over the 300KB WhatsApp cliff
         below, which is the constraint that actually matters. WebP stays out
         either way, because LinkedIn will not render it. */
      expect(url, `${url} is not a format the previews render`).toMatch(/\.(png|jpe?g)$/);
      expect(fs.existsSync(local(url)), `${url} is in public/`).toBe(true);
    }
  });

  it.each([...referenced])('%s is 1200x630 and under the 300KB WhatsApp limit', async (url) => {
    /* This used to be asserted for the home card alone. Every card is pasted
       into the same chat windows, so every card is held to it. */
    const file = local(url);
    const meta = await sharp(file).metadata();
    expect([meta.width, meta.height], `${url} is ${meta.width}x${meta.height}`).toEqual([1200, 630]);
    expect(fs.statSync(file).size, `${url} is over the WhatsApp limit`).toBeLessThan(300 * 1024);
  });

  it('the home card is 1200×630 and under the 300KB WhatsApp limit', async () => {
    const file = local('https://preqal.org/og/home.jpg');
    const meta = await sharp(file).metadata();
    expect([meta.width, meta.height]).toEqual([1200, 630]);
    expect(meta.format).toBe('jpeg');
    expect(fs.statSync(file).size).toBeLessThan(300 * 1024);
  });

  it('the home page, the fallback and the Organization all share the home card', () => {
    expect(read('index.html')).toContain('content="https://preqal.org/og/home.jpg"');
    expect(read('components/SEO.tsx')).toContain("'https://preqal.org/og/home.jpg'");
    expect(read('seo/organizationSchema.ts')).toContain("image: 'https://preqal.org/og/home.jpg'");
  });

  it('every service and guide page has a card of its own', () => {
    /* All seven service pages once shared one card, and the guides shared one
       that said "Free quality management templates". */
    const own = Object.entries(routeMeta).filter(([route]) => /^\/(services|guides|resources)(\/|$)/.test(route)).map(([, m]) => m.ogImage);
    expect(own.length).toBeGreaterThan(0);
    expect(new Set(own).size).toBe(own.length);
  });

  it('no WebP card is left for an old link to find', () => {
    expect(fs.readdirSync(path.join(root, 'public/og')).filter((f) => f.endsWith('.webp'))).toEqual([]);
  });

  it('the build no longer redraws the cards', () => {
    expect(JSON.parse(read('package.json')).scripts.build).not.toMatch(/generate-og/);
  });
});

describe('the favicon badge', () => {
  // Previews fetch /favicon.ico by name; a site with only <link rel="icon"> PNGs shows no badge.
  it('favicon.ico exists and is linked', () => {
    expect(fs.existsSync(path.join(root, 'public/favicon.ico'))).toBe(true);
    expect(read('index.html')).toMatch(/<link rel="(shortcut )?icon" href="\/favicon\.ico"/);
  });
});

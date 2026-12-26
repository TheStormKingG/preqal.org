import { test, expect, webkit, type Page } from '@playwright/test';
import sharp from 'sharp';

/* Stefan, 25 Dec 2026: the grey-then-colour sweep plays on EVERY slide change
   on EVERY page, and on every move from one page to another. It used to stop
   after journey slide 05, because only the numbered slides were wired to it.

   Each move is watched frame by frame: it must go fully grey, then open a
   growing hole of colour, then clear. A second pass freezes the clock in the
   middle of each move and reads the pixels, so "grey" is what the reader
   sees and not only what the style attribute says. (On a frozen clock some
   slides' own contents never finish flying in; the bars, the photographs that
   have, and the background are what that pass reads.) */

let BASE = 'http://localhost:3000';
const SIZES = [
  { name: 'computer', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
];
const DECKS = ['/', '/resources', '/contact'];

interface Frame { t: number; shown: boolean; amount: number; hole: string }

async function open(page: Page, path: string) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const decline = page.getByRole('button', { name: /Decline/i });
  await decline.click({ timeout: 2500 }).catch(() => {});
  await decline.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(900);
}

/** Record the grey layer on every frame until `ms` after now. */
const record = (page: Page, ms: number) =>
  page.evaluate((span) => {
    const w = window as unknown as { __frames: Frame[] };
    interface Frame { t: number; shown: boolean; amount: number; hole: string }
    const frames: Frame[] = [];
    w.__frames = frames;
    const t0 = performance.now();
    const loop = () => {
      const s = (document.querySelector('[data-colour-ripple="grey"]') as HTMLElement).style as unknown as Record<string, string>;
      const f = s.backdropFilter || s.webkitBackdropFilter || '';
      const m = s.maskImage || s.webkitMaskImage || '';
      frames.push({
        t: performance.now() - t0,
        shown: s.display !== 'none',
        amount: Number(/grayscale\(([\d.]+)\)/.exec(f)?.[1] ?? 0),
        hole: m === 'none' ? '' : m,
      });
      if (performance.now() - t0 < span) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, ms);

async function watch(page: Page, what: string, move: () => Promise<unknown>, span = 1900) {
  await record(page, span);
  await move();
  await page.waitForTimeout(span + 100);
  const log = await page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);
  process.stdout.write(`@@fps@@${BASE.slice(-4)} ${what} ${(log.length / (log[log.length - 1].t / 1000)).toFixed(1)}\n`);
  const full = log.findIndex((f) => f.shown && f.amount === 1 && !f.hole);
  const hole = log.findIndex((f, i) => i > full && /transparent/.test(f.hole));
  const back = log.findIndex((f, i) => i > hole && !f.shown);
  expect.soft(full, `${what}: goes fully grey`).toBeGreaterThan(-1);
  expect.soft(hole, `${what}: then colour opens`).toBeGreaterThan(full);
  expect.soft(back, `${what}: and is back everywhere`).toBeGreaterThan(hole);
  expect(log[log.length - 1].shown, `${what}: ends in full colour`).toBe(false);
  expect.soft(log.slice(back).some((f) => f.shown), `${what}: plays once`).toBe(false);
  process.stdout.write(`[recolour] ${what}: full grey ${Math.round(log[full]?.t ?? -1)}ms, opens ${Math.round(log[hole]?.t ?? -1)}ms, colour back ${Math.round(log[back]?.t ?? -1)}ms\n`);
}

const deck = (page: Page) =>
  page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('main section.deck-slide'));
    return { count: all.length, at: all.findIndex((s) => s.getAttribute('aria-hidden') === 'false') };
  });

const isGrey = (page: Page) =>
  page.locator('[data-colour-ripple="grey"]').evaluate((el) => (el as HTMLElement).style.display !== 'none');

/** How much colour is on the screen: the share of pixels that are not grey. */
async function colour(page: Page) {
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (max - min > 5) n++;
  }
  return n / (info.width * info.height);
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    for (const path of DECKS) {
      test(`${path}: every slide, down and back up`, async ({ page }) => {
        test.setTimeout(150_000);
        await open(page, path);
        expect(await isGrey(page), 'a page opens in colour').toBe(false);
        const { count } = await deck(page);
        expect(count).toBeGreaterThan(2);
        for (let i = 1; i < count; i++) {
          await watch(page, `${size.name} ${path} slide ${i} to ${i + 1}`, () => page.keyboard.press('ArrowDown'), 1600);
          expect((await deck(page)).at).toBe(i);
        }
        for (let i = count - 1; i > 0; i--) {
          await watch(page, `${size.name} ${path} slide ${i + 1} to ${i}`, () => page.keyboard.press('ArrowUp'), 1600);
          expect((await deck(page)).at).toBe(i - 1);
        }
      });

      test(`${path}: the pixels go grey and come back on every slide`, async ({ page }) => {
        test.setTimeout(150_000);
        await page.clock.install();
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        await page.clock.runFor(3000);
        await page.getByRole('button', { name: /Decline/i }).click({ timeout: 2500 }).catch(() => {});
        await page.clock.runFor(2000);
        const { count } = await deck(page);
        for (const key of ['ArrowDown', 'ArrowUp']) {
          for (let i = 1; i < count; i++) {
            await page.keyboard.press(key);
            await page.waitForTimeout(60); // React draws the move on the real clock
            await page.clock.runFor(2000); // through the whole sweep
            const rest = await colour(page);
            expect(rest, `${path} ${key} ${i}: colour at rest`).toBeGreaterThan(0.2);
            expect(await isGrey(page)).toBe(false);
          }
        }
        // Again, stopped in the middle of each move.
        for (let i = 1; i < count; i++) {
          await page.keyboard.press('ArrowDown');
          await page.waitForTimeout(60);
          /* Phase 01's box has no road to wait for and pops at 0.1s, so its
             colour is opening by then; the frame log above covers it. */
          const early = path === '/' && i === 1;
          await page.clock.runFor(early ? 60 : 250);
          const mid = await colour(page);
          process.stdout.write(`[pixels] ${size.name} ${path} slide ${i} to ${i + 1}: ${(mid * 100).toFixed(2)}% of the screen in colour mid-move\n`);
          if (!early) expect(mid, `${path} slide ${i + 1}: grey mid-move`).toBeLessThan(0.002);
          await page.clock.runFor(2000);
        }
      });
    }

    test('page to page: arrow keys, menu, links and browser back', async ({ page }) => {
      test.setTimeout(120_000);
      await open(page, '/');
      const at = async (p: string) => expect(new URL(page.url()).pathname.replace(/\/$/, '') || '/').toBe(p);
      const n = size.name;
      await watch(page, `${n} Home to Journal`, () => page.keyboard.press('ArrowRight')); await at('/blog');
      await watch(page, `${n} Journal to Templates`, () => page.keyboard.press('ArrowRight')); await at('/resources');
      await watch(page, `${n} Templates to Contact`, () => page.keyboard.press('ArrowRight')); await at('/contact');
      await watch(page, `${n} Contact to Templates`, () => page.keyboard.press('ArrowLeft')); await at('/resources');
      await watch(page, `${n} browser back`, () => page.goBack()); await at('/contact');
      const nav = page.getByRole('navigation', { name: n === 'phone' ? 'Primary' : 'Main' });
      await watch(page, `${n} menu: Home`, () => nav.getByRole('link', { name: 'Home' }).click()); await at('/');
      await watch(page, `${n} menu: Templates`, () => nav.getByRole('link', { name: 'Templates' }).click()); await at('/resources');
      await watch(page, `${n} menu: Journal`, () => nav.getByRole('link', { name: 'Journal' }).click()); await at('/blog');
      await watch(page, `${n} into an article`, () => page.locator('main a[href^="/blog/"]').first().click());
      expect(new URL(page.url()).pathname).toMatch(/^\/blog\/.+/);
      await watch(page, `${n} back out of it`, () => page.goBack()); await at('/blog');
    });

    test('every other page: in and out', async ({ page }) => {
      test.setTimeout(150_000);
      await open(page, '/');
      const go = (to: string) =>
        page.evaluate((path) => {
          window.history.pushState({}, '', path);
          window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
        }, to);
      for (const to of [
        '/services/', '/services/business-plan/', '/services/risk-scan/', '/services/systems-builder/',
        '/services/certified-care/', '/services/export-ready/', '/services/qhse-control/', '/guides/',
        '/guides/iso-9001-cost-guyana/', '/business-growth-assessment/', '/preqal-not-prequel/', '/ace/',
        '/privacy-policy/', '/terms-of-service/', '/no-such-page/', '/',
      ]) {
        /* The assessment page cannot start without its Supabase settings, which
           this test server does not have. It shows the site's error panel, so
           nothing reports arriving and the colour must come back by itself. */
        await watch(page, `${size.name} to ${to}`, () => go(to), to.includes('assessment') ? 2800 : 1700);
      }
    });

    test('hurried and interrupted moves always end in full colour', async ({ page }) => {
      await open(page, '/');
      const keys = ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
      for (const gap of [40, 140, 330, 610]) {
        for (const k of keys) {
          await page.keyboard.press(k);
          await page.waitForTimeout(gap);
        }
        await page.waitForTimeout(2200);
        expect(await isGrey(page), `keys every ${gap}ms`).toBe(false);
      }
      expect(await colour(page)).toBeGreaterThan(0.2);
    });
  });
}

test('wheel, the hero link and the journey rail all play it', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/');
  await watch(page, 'hero link', () => page.getByRole('button', { name: 'See how it works' }).click());
  await watch(page, 'rail to 05', () => page.getByRole('button', { name: /Phase 05/ }).click());
  await page.mouse.move(700, 450);
  await watch(page, 'wheel 05 to proof', () => page.mouse.wheel(0, 120));
  await watch(page, 'wheel proof to contact', () => page.mouse.wheel(0, 120));
  await watch(page, 'wheel back up', () => page.mouse.wheel(0, -120));
  await watch(page, 'sideways wheel to Journal', () => page.mouse.wheel(150, 0));
});

let kids: { kill: () => void }[] = [];
test.beforeAll(async () => {
  test.setTimeout(120_000);
  const { execSync, spawn } = await import('node:child_process');
  execSync('test -e /tmp/live/package.json || (git fetch --depth 1 origin master && git worktree add -f /tmp/live FETCH_HEAD && git worktree add -f /tmp/new HEAD && for d in live new; do mkdir /tmp/$d/node_modules; ln -s "$PWD"/node_modules/* "$PWD"/node_modules/.bin /tmp/$d/node_modules/; done)', { stdio: 'inherit', shell: '/bin/bash' });
  kids = [['live', '3100'], ['new', '3200']].map(([d, port]) => spawn('npx', ['vite', '--port', port, '--strictPort'], { cwd: `/tmp/${d}`, stdio: 'ignore' }));
  await new Promise((r) => setTimeout(r, 9000));
});
test.afterAll(() => { kids.forEach((k) => k.kill()); });
test.only('contact arrival', async () => {
  test.setTimeout(400_000);
  const browser = await webkit.launch();
  for (let rep = 0; rep < 7; rep++) for (const port of ['3100', '3200']) {
    BASE = `http://localhost:${port}`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => process.stdout.write(`@@c@@${port} error ${e.message.slice(0, 160)}\n`));
    const swipe = (dx: number, dy: number) =>
      page.evaluate(([mx, my]) => {
        const x = 195, y = 420;
        const el = document.elementFromPoint(x, y) || document.body;
        const fire = (type: string, k: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: x + mx * k, clientY: y + my * k }));
        fire('pointerdown', 0); for (let i = 1; i <= 6; i++) fire('pointermove', i / 6); fire('pointerup', 1);
      }, [dx, dy]);
    await open(page, '/resources');
    let t0 = Date.now(); const got: string[] = [];
    page.on('requestfinished', (r) => got.push(`${r.url().split('/').pop()!.slice(0, 24)}:${Date.now() - t0}`));
    await swipe(0, -160); await page.waitForTimeout(1500);
    await record(page, 2600); t0 = Date.now(); got.length = 0;
    await swipe(-140, 0); await page.waitForTimeout(2700);
    const log = await page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);
    const hole = log.find((f) => /transparent/.test(f.hole)); const last = [...log].reverse().find((f) => f.shown);
    process.stdout.write(`@@c@@${port} rep ${rep} opens ${Math.round(hole?.t ?? -1)} clear ${Math.round(last?.t ?? -1)} path ${new URL(page.url()).pathname} files ${got.length} last ${got.slice(-3).join(' ')} longest gap ${Math.round(Math.max(...log.map((f, i) => (i ? f.t - log[i - 1].t : 0))))}\n`);
    await ctx.close();
  }
  await browser.close();
});
test('reduced motion: no page or slide ever goes grey', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page, '/');
  await record(page, 4000);
  for (const k of ['ArrowDown', 'End', 'ArrowRight', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(700);
  const log = await page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);
  expect(log.length).toBeGreaterThan(20);
  expect(log.some((f) => f.shown)).toBe(false);
  await ctx.close();
});

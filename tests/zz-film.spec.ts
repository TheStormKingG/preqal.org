import { test, chromium, type Page, type CDPSession } from '@playwright/test';
import fs from 'node:fs';
import { execSync, } from 'node:child_process';
/* TEMPORARY: recording, stills and built-site check, printed to the log. */
const B = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const touch = (cdp: CDPSession, type: string, y: number) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: type === 'touchEnd' ? [] : [{ x: 250, y, id: 1 }] });
const FPS = 30;
const dot = (page: Page, y: number | null) => page.evaluate((v) => {
  let d = document.getElementById('zz-dot');
  if (!d) { d = document.createElement('div'); d.id = 'zz-dot'; d.style.cssText = 'position:fixed;left:226px;top:-24px;width:48px;height:48px;border-radius:50%;background:rgba(15,23,42,.28);border:2px solid rgba(255,255,255,.85);z-index:9999;pointer-events:none'; document.body.appendChild(d); }
  d.style.opacity = v === null ? '0' : '1'; d.style.transform = `translateY(${v ?? 0}px)`;
}, y).catch(() => {});
for (const which of ['new'] as const) test(`film ${which}`, async () => {
  test.setTimeout(900_000);
  const dir = `zz-frames-${which}`;
  const browser = await chromium.launch({ args: ['--force-device-scale-factor=3', '--window-size=390,844', '--hide-scrollbars'] });
  const ctx = await browser.newContext({ viewport: null, deviceScaleFactor: undefined, hasTouch: true });
  /* Framer finds no animate() on Element and falls back to the film's clock; the colour line's own stays, and is stepped below. */
  await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); const e = Element.prototype as unknown as { animate?: unknown }; (HTMLElement.prototype as unknown as { animate?: unknown }).animate = e.animate; delete e.animate; } catch { /* none */ } });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => say(`@@note@@error ${e.message.slice(0, 200)}`));
  fs.mkdirSync(dir, { recursive: true });
  let f = 0;
  const steer = (t: number) => page.evaluate((now) => document.getAnimations().forEach((a) => {
    const b = a as Animation & { z?: number };
    if (b.z === undefined) { b.z = now; b.pause(); }
    const end = Number(a.effect?.getComputedTiming().endTime ?? Infinity);
    if (now - b.z >= end) a.finish(); else b.currentTime = now - b.z;
  }), t).catch(() => {});
  const frame = async (n = 1) => { for (let i = 0; i < n; i++) {
    await page.clock.runFor(1000 / FPS);
    await steer((f * 1000) / FPS);
    const path = `${dir}/${String(f).padStart(5, '0')}.jpg`;
    for (let k = 0; ; k++) try { await page.screenshot({ path, type: 'jpeg', quality: 95 }); break; } catch (e) { if (k > 3) throw e; await page.waitForTimeout(100); }
    f++;
  } };
  const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
  const move = async (a: number, b: number, secs: number) => { const k = Math.round(secs * FPS); for (let i = 1; i <= k; i++) { const y = a + (b - a) * ease(i / k); await touch(cdp, 'touchMove', y); await dot(page, y); await frame(); } };
  const still = (_: string) => {};
  let let_through = () => {};
  let slow = false;
  await page.route((u) => u.origin === B, async (route) => {
    if (route.request().resourceType() !== 'fetch' || !route.request().url().endsWith('/')) return route.fallback();
    if (slow) await new Promise<void>((ok) => { let_through = ok; });
    await route.fallback();
  });
  await page.clock.install({ time: 1000000 }); await page.clock.pauseAt(1001000);
  for (const path of ['/', '/blog/']) {
    const id = path === '/' ? 'home' : 'journal';
    slow = path !== '/';
    await page.goto(B + path, { waitUntil: 'networkidle' });
    if ((which as string) === 'old') await page.addStyleTag({ content: '[data-pull-grey]>*{bottom:auto!important;top:-29.5px!important;height:30px!important;border-bottom-width:1.5px!important}' });
    const ready = async () => { for (let i = 0; i < 40 && !(await page.evaluate(() => !!document.querySelector('#main .page-transition > *')).catch(() => false)); i++) await page.waitForTimeout(100); };
    await ready(); for (let i = 0; i < 6; i++) { await page.clock.runFor(700); await steer(1e7 + i * 700); await page.waitForTimeout(150); }
    await page.evaluate(() => document.getAnimations().forEach((a) => { delete (a as Animation & { z?: number }).z; if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }));
    await frame(14);
    if (path === '/') {
      await touch(cdp, 'touchStart', 260); await dot(page, 260); await move(260, 350, 0.7); still('home-1-short.jpg'); await frame(3); await touch(cdp, 'touchEnd', 0); await dot(page, null); await frame(20);
    }
    await touch(cdp, 'touchStart', 260); await dot(page, 260);
    await move(260, 330, 0.45); still(`${id}-2.jpg`); await move(330, 412, 0.5); still(`${id}-3-neck.jpg`); await move(412, 462, 0.45); still(`${id}-4-free.jpg`); await frame(8);
    await page.evaluate(() => document.querySelector('.page-transition')!.setAttribute('data-before', ''));
    await touch(cdp, 'touchEnd', 0); await dot(page, null);
    for (let i = 0; i < (slow ? 120 : 70); i++) {
      await frame();
      if (slow && i === 96) { let_through(); await page.waitForTimeout(300); }
      if (slow ? i % 12 === 5 : i % 4 === 2 && i < 50) still(`${id}-5-${String(i).padStart(3, '0')}.jpg`);
    }
    say(`@@note@@${id} fresh=${await page.evaluate(() => !document.querySelector('[data-before]'))} grey=${await page.evaluate(() => document.querySelector<HTMLElement>('[data-pull-grey]')!.style.display)}`);
    await frame(12);
  }
  for (let k = 0; k < 20; k++) try { execSync('which ffmpeg || sudo apt-get install -y -qq ffmpeg', { stdio: 'pipe' }); break; } catch { await new Promise((r) => setTimeout(r, 5000)); }
  execSync(`ffmpeg -loglevel error -framerate ${FPS} -i ${dir}/%05d.jpg -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -movflags +faststart -y zz-${which}.mp4`, { stdio: 'pipe' });
  say(`@@note@@film ${which} frames ${f} dpr ${await page.evaluate(() => devicePixelRatio)}`); await browser.close();
  out(`film-${which}.mp4`, fs.readFileSync(`zz-${which}.mp4`));
});


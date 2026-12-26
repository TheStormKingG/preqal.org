import { test, chromium, type Page, type CDPSession } from '@playwright/test';
import fs from 'node:fs';
import { execSync, spawn } from 'node:child_process';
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
test.only('film', async ({ browser }) => {
  test.setTimeout(420_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); delete (Element.prototype as unknown as { animate?: unknown }).animate; } catch { /* none */ } });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  fs.mkdirSync('zz-frames', { recursive: true });
  let f = 0;
  /* Everything CSS runs by itself is stepped by hand too, on the film's clock. */
  const steer = (t: number) => page.evaluate((now) => document.getAnimations().forEach((a) => { const b = a as Animation & { z?: number }; if (b.z === undefined) { b.z = now; b.pause(); } b.currentTime = now - b.z; }), t).catch(() => {});
  const frame = async (n = 1) => { for (let i = 0; i < n; i++) {
    await page.clock.runFor(1000 / FPS);
await steer((f * 1000) / FPS);
    const path = `zz-frames/${String(f).padStart(5, '0')}.jpg`; for (let k = 0; ; k++) try { await page.screenshot({ path, type: 'jpeg', quality: 95 }); break; } catch (e) { if (k > 3) throw e; await page.waitForTimeout(100); }
    f++;
  } };
  const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
  const move = async (a: number, b: number, secs: number) => { const k = Math.round(secs * FPS); for (let i = 1; i <= k; i++) { const y = a + (b - a) * ease(i / k); await touch(cdp, 'touchMove', y); await dot(page, y); await frame(); } };
  const still = (name: string) => out(name, fs.readFileSync(`zz-frames/${String(f - 1).padStart(5, '0')}.jpg`));
  await page.clock.install({ time: 1000000 }); await page.clock.pauseAt(1001000);
  for (const path of ['/', '/blog/']) {
    const id = path === '/' ? 'home' : 'journal';
    await page.goto(B + path, { waitUntil: 'networkidle' });
    const ready = async () => { for (let i = 0; i < 40 && !(await page.evaluate(() => !!document.querySelector('#main .page-transition > *')).catch(() => false)); i++) await page.waitForTimeout(100); };
    await ready(); for (let i = 0; i < 6; i++) { await page.clock.runFor(700); await steer(1e7 + i * 700); await page.waitForTimeout(150); }
    await page.evaluate(() => document.getAnimations().forEach((a) => { delete (a as Animation & { z?: number }).z; if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }));
    await frame(14);
    if (path === '/') {
      await touch(cdp, 'touchStart', 260); await dot(page, 260); await move(260, 385, 0.9); still('home-1-short.jpg'); await frame(4); await touch(cdp, 'touchEnd', 0); await dot(page, null); await frame(24);
    }
    await touch(cdp, 'touchStart', 260); await dot(page, 260);
    await move(260, 350, 0.5); still(`${id}-2.jpg`); await move(350, 412, 0.45); still(`${id}-3-neck.jpg`); await move(412, 445, 0.3); still(`${id}-4.jpg`); await move(445, 462, 0.25); still(`${id}-5-free.jpg`); await frame(8);
    await touch(cdp, 'touchEnd', 0); await dot(page, null); await frame(5); still(`${id}-6-release.jpg`); await frame(12); still(`${id}-7-spin.jpg`);
    let reloaded = false; page.on('domcontentloaded', () => { reloaded = true; });
    for (let i = 0; i < 6 && !reloaded; i++) await frame().catch(() => {});
    for (let i = 0; i < 60 && !reloaded; i++) await page.waitForTimeout(100);
    await page.waitForLoadState('networkidle'); await ready(); await page.waitForTimeout(400);
    say(`@@note@@${id} reloaded=${reloaded} at frame ${f}`);
    await frame(6); still(`${id}-8-fresh.jpg`); await frame(26); still(`${id}-9-closed.jpg`); await frame(14);
  }
  execSync('sudo apt-get install -y -qq ffmpeg', { stdio: 'pipe' });
  execSync(`ffmpeg -loglevel error -framerate ${FPS} -i zz-frames/%05d.jpg -c:v libx264 -preset slow -crf 15 -pix_fmt yuv420p -movflags +faststart -y zz.mp4`, { stdio: 'pipe' });
  out('film.mp4', fs.readFileSync('zz.mp4'));
});
test.skip('the built site opens held and closes', async ({ browser }) => {
  test.setTimeout(400_000);
  execSync('npm run build', { stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'https://placeholder.supabase.co', VITE_SUPABASE_ANON_KEY: 'placeholder', PUPPETEER_EXECUTABLE_PATH: chromium.executablePath() } });
  const srv = spawn('npx', ['vite', 'preview', '--port', '4600', '--strictPort'], { stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 4000));
    for (const path of ['/', '/resources/', '/blog/']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: 400_000, uploadThroughput: 200_000 });
      await page.goto(`http://localhost:4600${path}`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Decline/i }).click({ timeout: 2500 }).catch(() => {});
      await page.waitForTimeout(1500);
      say(`@@built@@${path} html has drop=${(await (await page.request.get(`http://localhost:4600${path}`)).text()).includes('data-pull-drop')}`);
      await page.addInitScript(() => {
        const w = window as unknown as { __g: [number, number, string, number][] }; w.__g = []; let last = '';
        const look = () => { const m = document.getElementById('main'); const l = document.querySelector('[data-pull-drop]');
          if (m) { const row: [number, number, string, number] = [Math.round(performance.now()), Math.round(parseFloat(getComputedStyle(m).translate.split(' ')[1] ?? '0')), l ? getComputedStyle(l).visibility : 'none', document.querySelector('#main h1') ? 1 : 0]; const k = row.slice(1).join(); if (k !== last) { w.__g.push(row); last = k; } }
          requestAnimationFrame(look); }; requestAnimationFrame(look);
      });
      await touch(cdp, 'touchStart', 200); for (let i = 1; i <= 14; i++) { await touch(cdp, 'touchMove', 200 + i * 17); await page.waitForTimeout(30); } await touch(cdp, 'touchEnd', 0);
      await page.waitForTimeout(1000);
      for (let i = 0; i < 4; i++) { out(`built${path.replace(/\//g, '') || 'home'}-${i}.jpg`, await page.screenshot({ type: 'jpeg', quality: 80 })); await page.waitForTimeout(120); }
      await page.waitForTimeout(5000);
      say(`@@built@@${path} ${JSON.stringify(await page.evaluate(() => (window as unknown as { __g: unknown }).__g))}`);
      await ctx.close();
    }
  } finally { srv.kill(); }
});

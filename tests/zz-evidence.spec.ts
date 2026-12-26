import { test, chromium, webkit, devices, type Page, type CDPSession } from '@playwright/test';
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
  /* Framer finds no animate() on Element and falls back to the film's clock; the colour line's own stays, and is stepped below. */
  await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); const e = Element.prototype as unknown as { animate?: unknown }; (HTMLElement.prototype as unknown as { animate?: unknown }).animate = e.animate; delete e.animate; } catch { /* none */ } });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => say(`@@note@@error ${e.message.slice(0, 200)}`));
  fs.mkdirSync('zz-frames', { recursive: true });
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
    const path = `zz-frames/${String(f).padStart(5, '0')}.jpg`;
    for (let k = 0; ; k++) try { await page.screenshot({ path, type: 'jpeg', quality: 95 }); break; } catch (e) { if (k > 3) throw e; await page.waitForTimeout(100); }
    f++;
  } };
  const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
  const move = async (a: number, b: number, secs: number) => { const k = Math.round(secs * FPS); for (let i = 1; i <= k; i++) { const y = a + (b - a) * ease(i / k); await touch(cdp, 'touchMove', y); await dot(page, y); await frame(); } };
  const still = (name: string) => out(name, fs.readFileSync(`zz-frames/${String(f - 1).padStart(5, '0')}.jpg`));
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
  execSync('sudo apt-get install -y -qq ffmpeg', { stdio: 'pipe' });
  execSync(`ffmpeg -loglevel error -framerate ${FPS} -i zz-frames/%05d.jpg -c:v libx264 -preset slow -crf 15 -pix_fmt yuv420p -movflags +faststart -y zz.mp4`, { stdio: 'pipe' });
  out('film.mp4', fs.readFileSync('zz.mp4'));
});

/* A newer release is out: the browser really reloads, on the built site. */
test.only('built site, newer release', async () => {
  test.setTimeout(400_000);
  execSync('npm run build', { stdio: 'pipe', env: { ...process.env, VITE_SUPABASE_URL: 'https://placeholder.supabase.co', VITE_SUPABASE_ANON_KEY: 'placeholder', PUPPETEER_EXECUTABLE_PATH: chromium.executablePath() } });
  const srv = spawn('npx', ['vite', 'preview', '--port', '4600', '--strictPort'], { stdio: 'ignore' });
  const S = 'http://localhost:4600';
  try {
    await new Promise((r) => setTimeout(r, 4000));
    for (const engine of ['Android', 'Apple']) for (const [path, newer] of [['/', true], ['/blog/', true], ['/resources/', false]] as const) {
      const id = `${engine}-${path.replace(/\//g, '') || 'home'}`;
      const b = await (engine === 'Android' ? chromium : webkit).launch();
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, recordVideo: { dir: `zz-vid/${id}`, size: { width: 390, height: 844 } } });
      const page = await ctx.newPage(); const t0 = Date.now();
      page.on('pageerror', (e) => say(`@@built@@${id} error ${e.message.slice(0, 200)}`));
      await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
      await page.route((u) => u.origin === S, async (route) => {
        const q = route.request(); const u = q.url();
        if (/index-NEW/.test(u)) return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
        if (q.resourceType() !== 'fetch' || !u.endsWith('/')) { if (q.resourceType() === 'document' && q.isNavigationRequest()) await new Promise((r) => setTimeout(r, 250)); return route.fallback(); }
        await new Promise((r) => setTimeout(r, 600));
        const a = await route.fetch(); const t = await a.text();
        say(`@@built@@${id} files ${JSON.stringify(t.match(/\/assets\/index-[\w-]+\.(js|css)/g))}`);
        return route.fulfill({ response: a, body: newer ? t.replace(/\/assets\/index-[\w-]+\.js/, '/assets/index-NEW.js') : t });
      });
      await page.goto(S + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1800);
      await page.addInitScript(() => {
        const w = window as unknown as { __g: unknown[] }; w.__g = [['before', sessionStorage.getItem('zz-last')]]; let last = '';
        const look = () => {
          const m = document.getElementById('main'); const p = document.querySelector<HTMLElement>('[data-pull-grey]');
          const css = document.documentElement.classList.contains('pulled') ? getComputedStyle(document.body, '::before') : p && p.style.display !== 'none' ? getComputedStyle(p) : null;
          const y = css ? Math.round(parseFloat(css.transform.split(',')[5] ?? '0') || 0) : -1;
          const row = [Math.round(performance.now()), y, m ? Math.round(parseFloat(getComputedStyle(m).translate.split(' ')[1] ?? '0')) : null, document.documentElement.className, document.querySelector('#main h1') ? 1 : 0];
          const k = row.slice(1).join(); if (k !== last) { w.__g.push(row); last = k; }
          requestAnimationFrame(look);
        }; requestAnimationFrame(look);
      });
      await page.evaluate(() => { (window as unknown as { __here: boolean }).__here = true; const look = () => { const p = document.querySelector<HTMLElement>('[data-pull-grey]'); if (p && p.style.display !== 'none') sessionStorage.setItem('zz-last', String(Math.round(parseFloat(getComputedStyle(p).transform.split(',')[5] ?? '0') || 0))); requestAnimationFrame(look); }; look(); });
      say(`@@built@@${id} pull at ${Date.now() - t0}`);
      const fire = path === '/blog/' ? 'touch' : 'pointer';
      for (let go = 1; go <= 4; go++) { const moved = await page.evaluate(async (kind) => {
        let far = 0; const el = document.elementFromPoint(200, 200) || document.body;
        const go = (t: string, y: number) => { let e: Event; if (kind === 'touch') { e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); } else e = new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[t]}`, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: y }); el.dispatchEvent(e); };
        go('start', 200); for (let i = 1; i <= 16; i++) { await new Promise((r) => setTimeout(r, 30)); go('move', 200 + i * 15); far = Math.max(far, parseFloat(getComputedStyle(document.getElementById('main')!).translate.split(' ')[1] ?? '0') || 0); } go('end', 440); return far;
      }, fire).catch(() => 1); say(`@@built@@${id} go ${go} moved ${moved}`); if (moved) break; await page.waitForTimeout(700); }
      await page.waitForTimeout(5000);
      say(`@@built@@${id} reloaded=${await page.evaluate(() => !(window as unknown as { __here?: boolean }).__here)} ${JSON.stringify(await page.evaluate(() => (window as unknown as { __g?: unknown[] }).__g ?? null))}`);
      await ctx.close(); await b.close();
      out(`vid-${id}.webm`, fs.readFileSync(`zz-vid/${id}/${fs.readdirSync(`zz-vid/${id}`)[0]}`));
    }
  } finally { srv.kill(); }
});

test.only('Apple stills', async () => {
  test.setTimeout(120_000);
  const b = await webkit.launch();
  try {
    const page = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
    await page.addInitScript(() => { localStorage.setItem('preqal-analytics-consent', 'denied'); });
    await page.route((u) => u.origin === B, async (route) => { if (route.request().resourceType() === 'fetch' && route.request().url().endsWith('/')) await new Promise((r) => setTimeout(r, 4000)); await route.fallback(); });
    for (const path of ['/resources/', '/services/']) {
      const id = path.replace(/\//g, '');
      await page.goto(B + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
      const go = (kind: string, a: number, z: number, lift: boolean) => page.evaluate(async (o) => {
        const el = document.elementFromPoint(200, 200) || document.body;
        const f = (t: string, y: number) => { let e: Event; if (o.kind === 'touch') { e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); } else e = new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[t]}`, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: y }); el.dispatchEvent(e); };
        if (o.a === 200) f('start', 200);
        for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 40)); f('move', o.a + ((o.z - o.a) * i) / 10); }
        if (o.lift) f('end', o.z);
      }, { kind, a, z, lift });
      const kind = path === '/services/' ? 'touch' : 'pointer';
      await go(kind, 200, 290, false); out(`apple-${id}-1.jpg`, await page.screenshot({ type: 'jpeg', quality: 85 }));
      await go(kind, 290, 400, true); await page.waitForTimeout(500); out(`apple-${id}-2.jpg`, await page.screenshot({ type: 'jpeg', quality: 85 }));
      await page.waitForTimeout(1200); out(`apple-${id}-3.jpg`, await page.screenshot({ type: 'jpeg', quality: 85 }));
      await page.waitForTimeout(4500); out(`apple-${id}-4.jpg`, await page.screenshot({ type: 'jpeg', quality: 85 }));
    }
  } finally { await b.close(); }
});

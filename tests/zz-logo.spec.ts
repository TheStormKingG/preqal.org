import { test, chromium, webkit, type Page } from '@playwright/test';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
/* TEMPORARY: the logo going up under the bar, every frame, before (the live site) and after. */
const L = 'http://localhost:3000';
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
const FPS = 60;
for (const [which, engine, B] of [['after', 'Apple', L], ['before', 'Android', 'https://preqal.org'], ['after', 'Android', L]] as const) test(`logo film ${which} ${engine}`, async () => {
  test.setTimeout(1_200_000);
  const dir = `zz-logo-${which}-${engine}`; fs.mkdirSync(dir, { recursive: true });
  const b = await (engine === 'Android' ? chromium.launch({ args: ['--force-device-scale-factor=3', '--window-size=428,757', '--hide-scrollbars'] }) : webkit.launch());
  const ctx = await b.newContext(engine === 'Android' ? { viewport: null, deviceScaleFactor: undefined, hasTouch: true } : { viewport: { width: 428, height: 757 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); const e = Element.prototype as unknown as { animate?: unknown }; (HTMLElement.prototype as unknown as { animate?: unknown }).animate = e.animate; delete e.animate; } catch { /* none */ } });
  const page: Page = await ctx.newPage();
  page.on('pageerror', (e) => say(`@@note@@error ${e.message.slice(0, 200)}`));
  let f = 0; let id = '';
  const steer = (t: number) => page.evaluate((now) => document.getAnimations().forEach((a) => {
    const x = a as Animation & { z?: number };
    if (x.z === undefined) { x.z = now; x.pause(); }
    const end = Number(a.effect?.getComputedTiming().endTime ?? Infinity);
    if (now - x.z >= end) a.finish(); else x.currentTime = now - x.z;
  }), t).catch(() => {});
  const frame = async (n = 1) => { for (let i = 0; i < n; i++) {
    await page.clock.runFor(1000 / FPS); await steer((f * 1000) / FPS);
    const path = `${dir}/${String(f).padStart(5, '0')}.jpg`;
    for (let k = 0; ; k++) try { await page.screenshot({ path, type: 'jpeg', quality: 94 }); break; } catch (e) { if (k > 3) throw e; await page.waitForTimeout(100); }
    const m = await page.evaluate(() => { const l = document.querySelector<HTMLElement>('[data-pull-drop]')!; if (getComputedStyle(l).visibility !== 'visible') return null; const r = l.getBoundingClientRect(); const ring = l.querySelector<SVGElement>('.pull-ring')!; const k = ring.getBoundingClientRect(); return [r.top, r.bottom, k.top, k.bottom, Number(ring.style.opacity), parseFloat(document.getElementById('main')!.style.translate.split(' ')[1] ?? '0')].map((v) => +v.toFixed(1)); });
    say(`@@note@@${which}-${engine}-${id} ${f} ${JSON.stringify(m)}`);
    f++;
  } };
  const touch = (kind: string, t: string, y: number) => page.evaluate(({ kind, t, y }) => {
    const el = document.elementFromPoint(200, 260) || document.body; let e: Event;
    if (kind === 'touch') { e = new Event(`touch${t}`, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'end' ? [] : [{ clientX: 200, clientY: y }] }); } else e = new PointerEvent(`pointer${{ start: 'down', move: 'move', end: 'up' }[t]}`, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: y });
    el.dispatchEvent(e);
  }, { kind, t, y });
  const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
  await page.clock.install({ time: 1000000 }); await page.clock.pauseAt(1001000);
  for (const path of ['/', '/blog/', '/services/qhse-control/']) {
    if (path === '/services/qhse-control/' && which === 'before') continue;
    id = path.replace(/\//g, '') || 'home'; const kind = path === '/' ? 'pointer' : 'touch';
    await page.goto(B + path, { waitUntil: 'networkidle' });
    for (let i = 0; i < 40 && !(await page.evaluate(() => !!document.querySelector('#main .page-transition > *')).catch(() => false)); i++) await page.waitForTimeout(100);
    for (let i = 0; i < 6; i++) { await page.clock.runFor(700); await steer(1e7 + i * 700); await page.waitForTimeout(150); }
    await page.evaluate(() => document.getAnimations().forEach((a) => { delete (a as Animation & { z?: number }).z; if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }));
    // The deck lets the first touch of a page on a stopped clock go by.
    if (path === '/') { await touch(kind, 'start', 260); await touch(kind, 'move', 300); await page.clock.runFor(200); await touch(kind, 'move', 262); await touch(kind, 'end', 262); await page.clock.runFor(2500); }
    say(`@@note@@${which}-${engine}-${id} starts ${f}`);
    await frame(6);
    for (const far of [105, 205]) {
      await touch(kind, 'start', 260); const n = Math.round((far / 205) * 50) + 8;
      for (let i = 1; i <= n; i++) { await touch(kind, 'move', 260 + far * ease(i / n)); await frame(); }
      await frame(5); await touch(kind, 'end', 260 + far);
      if (far === 105) { await frame(32); continue; }
      for (let i = 0; i < 95; i++) { await frame(); if (i === 20) await page.waitForTimeout(400); }
    }
    say(`@@note@@${which}-${engine}-${id} ends ${f}`);
  }
  await b.close();
  for (let k = 0; k < 20; k++) try { execSync('which ffmpeg || sudo apt-get install -y -qq ffmpeg', { stdio: 'pipe' }); break; } catch { await new Promise((r) => setTimeout(r, 5000)); }
  execSync(`ffmpeg -loglevel error -framerate ${FPS} -i ${dir}/%05d.jpg -c:v libx264 -preset slow -crf 14 -pix_fmt yuv444p -y ${dir}.mp4`, { stdio: 'pipe' });
  out(`logo-${which}-${engine}.mp4`, fs.readFileSync(`${dir}.mp4`));
});

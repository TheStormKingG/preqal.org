import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
/* TEMPORARY: the hover filmed frame by frame. Not for master. */
const say = (s: string) => process.stdout.write(`${s}\n`);
const out = (name: string, b: Buffer) => { const s = b.toString('base64'); for (let i = 0, n = 0; i < s.length; i += 6000, n++) say(`@@${name}@@${String(n).padStart(5, '0')}@@${s.slice(i, i + 6000)}`); };
for (const [id, path, slide, nth] of [['home', '/', 0, 0], ['handshake', '/contact', 0, 0], ['founder', '/contact', 2, 1]] as const) test(`film ${id}`, async ({ browser }) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem('preqal-analytics-consent', 'denied'); delete (Element.prototype as unknown as { animate?: unknown }).animate; } catch { /* none */ } });
  const page: Page = await ctx.newPage();
  await page.clock.install({ time: 1000000 }); await page.clock.pauseAt(1001000);
  await page.goto(`http://localhost:3000${path}`, { waitUntil: 'networkidle' });
  const settle = async () => { for (let i = 0; i < 6; i++) { await page.clock.runFor(700); await page.waitForTimeout(120); } };
  await settle();
  for (let i = 0; i < slide; i++) { await page.keyboard.press('ArrowDown'); await settle(); }
  const dir = `zz-f-${id}`; fs.mkdirSync(dir, { recursive: true });
  const q = (await page.locator('[data-tilt-frame]').nth(nth).boundingBox())!;
  const card = page.locator('[data-tilt-card]').nth(nth);
  // Outside left, in at the top left, across to the bottom right, out.
  const pts: [number, number, number][] = [[0, -0.2, 0.15], [12, -0.2, 0.15], [24, 0.15, 0.15], [54, 0.15, 0.15], [90, 0.85, 0.85], [114, 0.85, 0.85], [124, 1.2, 0.85], [165, 1.2, 0.85]];
  const at = (f: number) => { for (let i = 1; i < pts.length; i++) if (f <= pts[i][0]) { const a = pts[i - 1], b = pts[i], p = (f - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]; } return [1.2, 0.85]; };
  const rows: string[] = [];
  for (let f = 0; f < 165; f++) {
    const [u, v] = at(f); const x = q.x + q.width * u, y = q.y + q.height * v;
    await page.mouse.move(x, y); await page.clock.runFor(1000 / 30);
    await page.evaluate(([x, y]) => { let c = document.getElementById('zz-c'); if (!c) { c = document.createElement('div'); c.id = 'zz-c'; c.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;width:0;height:0'; c.innerHTML = '<svg width="26" height="34" viewBox="0 0 26 34" style="display:block"><path d="M2 2v25l6.5-6 4 9.5 4.5-2-4-9.2h9z" fill="#0f172a" stroke="#fff" stroke-width="2"/></svg>'; document.body.appendChild(c); } c.style.left = `${x}px`; c.style.top = `${y}px`; }, [x, y]);
    if (f % 6 === 0) rows.push(`${f}:${await card.evaluate((e) => (e as HTMLElement).style.transform.replace(/perspective\([^)]*\) ?/, ''))}`);
    await page.screenshot({ path: `${dir}/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  say(`@@note@@hover ${id} box ${JSON.stringify(q)} ${rows.join(' | ')}`);
  execSync(`(which ffmpeg >/dev/null || sudo apt-get install -y -qq ffmpeg >/dev/null 2>&1); ffmpeg -loglevel error -framerate 30 -i ${dir}/%04d.jpg -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -y ${dir}.mp4`, { stdio: 'pipe' });
  out(`hover-${id}.mp4`, fs.readFileSync(`${dir}.mp4`));
  await ctx.close();
});

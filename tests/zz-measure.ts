/* TEMPORARY: measures every button in view. Not for master. */
export const measure = (rootSel: string) => {
  const out: any[] = []; const r1 = (n: number) => Math.round(n * 10) / 10;
  const vis = (e: Element) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; for (let p: Element | null = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity < 0.3) return false; if (p.getAttribute('aria-hidden') === 'true') return false; } return true; };
  const fixed = (e: Element) => { for (let p: Element | null = e; p; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true; return false; };
  const painted = (e: Element) => { const c = getComputedStyle(e); return (c.backgroundImage !== 'none') || (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(c.backgroundColor)) || c.boxShadow !== 'none' || (parseFloat(c.borderTopWidth) > 0 && parseFloat(c.borderLeftWidth) > 0 && !/, 0\)$/.test(c.borderTopColor)); };
  const sel = 'button, a[href], summary, select, input:not([type=hidden]), textarea, [role=button], label';
  const els = [...document.querySelectorAll(rootSel)].flatMap((r) => [...r.querySelectorAll(sel)]).filter((e, i, a) => a.indexOf(e) === i);
  for (const e of els as HTMLElement[]) {
    if (!vis(e)) continue;
    if (e.tagName === 'LABEL' && !e.querySelector('input[type=checkbox],input[type=radio]')) continue;
    if (/checkbox|radio/.test((e as HTMLInputElement).type || '') && e.closest('label')) continue;
    const seen = () => { const r = e.getBoundingClientRect(); const y = r.top + r.height / 2, x = r.left + r.width / 2; if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false; if (e.closest('.deck-slide') ? false : !fixed(e) && (r.top < 90 || r.bottom > innerHeight - 70) && r.height < innerHeight - 200) return false; const h = document.elementFromPoint(x, y); return !!h && (e.contains(h) || h.contains(e) && getComputedStyle(e).display === 'inline'); };
    if (!seen()) e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior });
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    const label = (e.getAttribute('aria-label') || (e as HTMLInputElement).placeholder || e.innerText || (e as HTMLInputElement).name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName);
    const parentText = (() => { let p = e.parentElement; while (p && getComputedStyle(p).display === 'inline') p = p.parentElement; return (p?.innerText || '').trim().replace(/\s+/g, ' '); })();
    const inline = e.tagName === 'A' && !!e.closest('[data-print-links]') || e.tagName === 'A' && cs.display === 'inline' && !painted(e) && parentText.length > (e.innerText || '').trim().replace(/\s+/g, ' ').length + 3 && !e.parentElement!.matches('ul,ol,nav');
    let box: HTMLElement = e; if (!painted(e)) { const k = ([...e.querySelectorAll('*')] as HTMLElement[]).find((x) => !x.closest('svg') && painted(x) && x.innerText?.trim() && vis(x)); if (k) box = k; }
    const isPainted = painted(box); const b = box.getBoundingClientRect(); const scale = box.offsetHeight ? b.height / box.offsetHeight : 1; const bc = getComputedStyle(box);
    const items: { x1: number; x2: number; y1: number; y2: number; t: string }[] = []; let lh = 0, fs = 0;
    const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode; if (!n.textContent!.trim()) continue; const pe = n.parentElement!; if (!vis(pe) || pe.closest('.sr-only')) continue; const pc = getComputedStyle(pe); const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.width > 1) items.push({ x1: q.left, x2: q.right, y1: q.top, y2: q.bottom, t: 'text' }); const f = parseFloat(pc.fontSize); if (f > fs) { fs = f; lh = pc.lineHeight === 'normal' ? f * 1.2 : parseFloat(pc.lineHeight); } }
    const texts = items.filter((i) => i.t === 'text');
    for (const s of box.querySelectorAll('svg')) { if (!vis2(s)) continue; const q = s.getBoundingClientRect(); items.push({ x1: q.left, x2: q.right, y1: q.top, y2: q.bottom, t: 'icon' }); }
    function vis2(s: Element) { const q = s.getBoundingClientRect(); return q.width > 4 && q.height > 4 && getComputedStyle(s).opacity !== '0'; }
    const lines = new Set(texts.map((t) => Math.round((t.y1 + t.y2) / 2 / (6 * scale)))).size; const icons = items.filter((i) => i.t === 'icon').length;
    items.sort((a, z) => a.x1 - z.x1); const L = items.length ? Math.min(...items.map((i) => i.x1)) - b.left : 0; const R = items.length ? b.right - Math.max(...items.map((i) => i.x2)) : 0;
    const icon = !icons || !texts.length ? '' : lines > 1 ? '' : items[0].t === 'icon' ? 'start' : items[items.length - 1].t === 'icon' ? 'end' : '';
    const bw = parseFloat(bc.borderTopWidth) || 0; const V = texts.length ? (b.height - lines * lh * scale) / 2 : 0;
    // The real tap area: how far from the middle the element still answers.
    const hit = (dx: number, dy: number) => { const rr = e.getClientRects()[0] || r; const x0 = rr.left + rr.width / 2, y0 = rr.top + rr.height / 2; let n = 0; const max = Math.max(r.width, r.height) + 30; while (n < max) { const x = x0 + dx * (n + 1), y = y0 + dy * (n + 1); if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) break; const h = document.elementFromPoint(x, y); if (!h || !(e === h || e.contains(h))) break; n++; } return n; };
    const c0 = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const covered = !(c0 && (c0 === e || e.contains(c0)));
    const [u, d, l, rt] = [hit(0, -1), hit(0, 1), hit(-1, 0), hit(1, 0)];
    const chip = b.height > 90 || (b.width > 340 && b.height > 60 && !!icons && e.tagName === 'A' && lines < 4 && bc.display === 'flex') || (box === e && !!e.querySelector('h2,h3,p,img')) ;
    const kind = field ? 'field' : e.tagName === 'LABEL' ? 'tick box' : inline ? 'link in a sentence' : chip ? 'card' : !texts.length ? 'icon' : isPainted ? 'button' : 'text button';
    const over = box.scrollWidth > box.clientWidth + 1 && bc.display !== 'inline' && !field || texts.some((t) => t.x2 > b.right + 0.5 || t.x1 < b.left - 0.5);
    const where = e.closest('header') ? 'top bar' : e.closest('nav[aria-label="Primary"]') ? 'tab bar' : e.closest('footer') ? 'footer' : e.closest('[role=dialog]') ? (e.closest('[role=dialog]')!.getAttribute('aria-label') || 'box') : 'page';
    const af = getComputedStyle(e, '::after'); const er = e.getClientRects()[0] || r; const sc = (e as HTMLElement).offsetHeight ? r.height / (e as HTMLElement).offsetHeight : 1; let nw = cs.display === 'inline' ? er.width : r.width, nh = cs.display === 'inline' ? er.height : r.height; const mid = cs.display === 'inline' ? er : r;
    if (af.content !== 'none' && af.position === 'absolute') { nw = Math.max(nw, parseFloat(af.width) * sc); nh = Math.max(nh, parseFloat(af.height) * sc); }
    let oy = fixed(e) ? 0 : scrollY, ox = 0; for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) { oy += q.scrollTop; ox += q.scrollLeft; } const cx = mid.left + mid.width / 2 + ox, cy = mid.top + mid.height / 2 + oy;
    out.push({ nx1: r1(cx - nw / 2), nx2: r1(cx + nw / 2), ny1: r1(cy - nh / 2), ny2: r1(cy + nh / 2), fixed: fixed(e), where, kind, label, w: r1(b.width), h: r1(b.height), L: r1(L), R: r1(R), V: r1(V), pad: [bc.paddingTop, bc.paddingRight, bc.paddingBottom, bc.paddingLeft].map((p) => r1(parseFloat(p))), fs: r1(fs * scale), lh: r1(lh * scale), lines, icon, bw, scale: Math.round(scale * 100) / 100, tapW: l + rt + 1, tapH: u + d + 1, covered, over, x: r1(b.left), y: r1(b.top + scrollY), tx: r1((e.getClientRects()[0] || r).left + (e.getClientRects()[0] || r).width / 2 - l), ty: r1((e.getClientRects()[0] || r).top + (e.getClientRects()[0] || r).height / 2 - u + scrollY), par: (() => { const p = e.parentElement; return p ? [...document.querySelectorAll('*')].indexOf(p) : 0; })(), cls: (box.className?.toString() || '').slice(0, 90) });
  }
  return out;
};

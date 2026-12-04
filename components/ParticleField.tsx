import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

/* ─── The particle field ───
   A quiet field of dark dust behind every page, on the light ground. It is
   mounted once in App, fixed to the screen, so it carries on undisturbed
   from page to page.

   At rest it is nearly still: each grain drifts very slowly towards the
   reader, and the whole field leans a little away from the pointer, nearer
   grains more than far ones, so it reads as depth.

   When the reader moves the field jumps: a burst of speed stretches every
   grain into a streak radiating from the centre of the screen, then the
   speed decays and the streaks shorten back into grains. Three things count
   as moving: changing slide in a deck (a full burst), opening another page
   (a full burst), and scrolling a long page (a small push for each stretch
   scrolled, so a slow read barely stirs it). Moving down or forward flies
   forward (streaks rush outward); moving back up flies backward.

   Each grain lives in a simple 3D box: x and y across the screen, z for
   depth (1 is far, near 0 is close). It is drawn at x/z, y/z from the
   centre, so a grain whose z shrinks slides outward and grows, which is all
   a "warp" is. A streak is the line between where a grain was a moment ago
   and where it is now.

   Canvas 2D, a few hundred grains, paused when the tab is hidden. With
   reduced motion it is drawn once and never moves. */

interface Grain { x: number; y: number; z: number; tone: number; size: number }

const FAR = 1;
const NEAR = 0.06;
const DRIFT = 0.00003;      // depth lost per ms at rest: barely moving
const KICK = 0.0021;        // depth per ms added by one slide change
const MAX_SPEED = 0.0034;   // so two quick changes do not turn the field to noise
const DECAY_MS = 380;       // time for the burst to fall to about a third
const STREAK_MS = 46;       // how far back in time a streak's tail reaches
const LEAN_PX = 26;         // how far the nearest grains shift for a pointer at the screen edge
const INK = '15, 23, 42';   // slate-900
const AMBER = '180, 83, 9'; // amber-700, for a few grains only

const spawn = (g: Partial<Grain>, far: boolean): Grain => {
  const out = g as Grain;
  // Spread wider than the screen so grains exist to fly in from the edges.
  out.x = (Math.random() * 2 - 1) * 0.9;
  out.y = (Math.random() * 2 - 1) * 0.9;
  out.z = far ? FAR - Math.random() * 0.08 : NEAR + Math.random() * (FAR - NEAR);
  out.tone = Math.random();
  out.size = 0.55 + Math.random() * 0.9;
  return out;
};

/** Fired by anything that should send the field into a burst. `detail` is 1 (forward) or -1 (back). */
export const WARP_EVENT = 'preqal:warp';
export const warp = (dir: 1 | -1 = 1) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(WARP_EVENT, { detail: dir }));
};

const SCROLL_KICK = KICK / 900; // a full burst takes about a screen and a bit of fast scrolling

const ParticleField: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /* The loop reads these; React only writes them. Keeping them in a ref means
     a slide change never tears down and rebuilds the field. */
  const live = useRef({ kick: 0, w: 0, h: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const grains: Grain[] = [];
    let raf = 0;
    let last = 0;
    let speed = 0;                 // burst speed, signed, in depth per ms
    const lean = { x: 0, y: 0 };   // eased pointer position, -1 to 1
    const aim = { x: 0, y: 0 };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      live.current.w = r.width;
      live.current.h = r.height;
      // About one grain per 5,500 square pixels: ~230 on a laptop, ~60 on a phone.
      const want = Math.max(50, Math.min(280, Math.round((r.width * r.height) / 5500)));
      while (grains.length < want) grains.push(spawn({}, false));
      grains.length = want;
    };

    const draw = (dt: number) => {
      const { w, h } = live.current;
      const cx = w / 2;
      const cy = h / 2;
      const reach = Math.max(w, h) * 0.62; // screen pixels per unit at z = 1
      ctx.clearRect(0, 0, w, h);

      // Take any pending kick, then let the burst die away.
      speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, speed + live.current.kick));
      live.current.kick = 0;
      speed *= Math.exp(-dt / DECAY_MS);
      if (Math.abs(speed) < 0.000002) speed = 0;
      const v = DRIFT + speed; // depth lost per ms (negative flies backward)
      const warp = Math.min(1, Math.abs(speed) / (KICK * 0.6));

      lean.x += (aim.x - lean.x) * Math.min(1, dt / 260);
      lean.y += (aim.y - lean.y) * Math.min(1, dt / 260);

      ctx.lineCap = 'round';
      for (const g of grains) {
        g.z -= v * dt;
        if (g.z < NEAR) spawn(g, true);
        else if (g.z > FAR) { spawn(g, false); g.z = NEAR + Math.random() * 0.1; }

        const near = 1 - g.z; // 0 far, ~1 close
        const shiftX = -lean.x * LEAN_PX * near;
        const shiftY = -lean.y * LEAN_PX * near;
        const px = cx + (g.x / g.z) * reach + shiftX;
        const py = cy + (g.y / g.z) * reach + shiftY;
        if (px < -40 || px > w + 40 || py < -40 || py > h + 40) {
          // Off-screen and heading further out: recycle rather than wait.
          if (v > 0) spawn(g, true);
          continue;
        }
        // Far grains fade in, so nothing pops into view.
        const fadeIn = Math.min(1, (FAR - g.z) / 0.12);
        const alpha = (0.16 + near * 0.34) * fadeIn * (1 - warp * 0.25);
        const size = g.size * (0.6 + near * 1.5);
        const rgb = g.tone > 0.93 ? AMBER : INK;

        if (warp > 0.03) {
          // The tail: where this grain was STREAK_MS ago.
          const zt = Math.min(FAR, Math.max(NEAR * 0.6, g.z + v * STREAK_MS));
          const tx = cx + (g.x / zt) * reach + shiftX;
          const ty = cy + (g.y / zt) * reach + shiftY;
          ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(50, now - last) : 16;
      last = now;
      draw(dt);
      raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!raf && !prefersReduced) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return; // a thumb is not a pointer to lean from
      aim.x = (e.clientX / window.innerWidth) * 2 - 1;
      aim.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onWarp = (e: Event) => {
      live.current.kick += (e as CustomEvent<number>).detail === -1 ? -KICK : KICK;
    };
    let lastY = window.scrollY;
    const onScroll = () => {
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      // Route changes jump the page to the top; that is not the reader scrolling.
      if (Math.abs(dy) > window.innerHeight * 3) return;
      live.current.kick += dy * SCROLL_KICK;
    };

    resize();
    const ro = new ResizeObserver(() => { resize(); if (prefersReduced) draw(0); });
    ro.observe(canvas);
    if (prefersReduced) draw(0);
    else start();
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (!prefersReduced) {
      window.addEventListener(WARP_EVENT, onWarp);
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    return () => {
      stop();
      ro.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener(WARP_EVENT, onWarp);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-particle-field
      className="pointer-events-none fixed inset-0 z-[-1] h-full w-full"
    />
  );
};

export default ParticleField;

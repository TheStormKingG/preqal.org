import React, { useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';

/* ─── Tilt card: the hero and phase photographs ───
   Desktop (a mouse or pen that can hover): the card lifts off the page and
   leans toward the pointer, as if the pointer had weight. The point under the
   pointer sinks away from the reader and the far side rises, so the card
   leans "down" wherever the pointer rests.

   Phones and tablets (no hover): there is no pointer, so the card follows the
   tilt of the device instead, the opposite way: tip the phone and the card
   tips against it, so the side that drops comes up toward the reader.
   The resting pose re-centres itself over a few seconds, so a reader lying on
   a couch sees the card flat, not stuck at an angle.

   The outer box never moves. It is what the pointer is measured against, so
   the card's own tilt cannot feed back into the reading, and it is what the
   page lays out, so nothing around the card shifts. Reduced motion turns the
   whole effect off. ─────────────────────────────────────────────────────── */

const MAX_TILT = 8; // degrees, either axis, pointer
const MAX_TILT_DEVICE = 9; // degrees, either axis, device
/* Negative: the card leans against the phone (Stefan, 9 Dec 2026). */
const DEVICE_GAIN = -0.6; // card degrees per degree of phone tilt
const RECENTRE = 0.004; // share of the gap to the resting pose closed per reading (~60 a second)

const REST_SHADOW = '12px 14px 32px rgba(163,177,198,0.55), -6px -6px 20px rgba(255,255,255,0.9)';

const tiltSpring = { stiffness: 150, damping: 16, mass: 0.8 };
const liftSpring = { stiffness: 260, damping: 22 };

/* ─── One shared device-orientation reader for every card on the page ─── */
type DeviceTilt = { topAway: number; rightAway: number };
const deviceListeners = new Set<(t: DeviceTilt) => void>();
let base: { beta: number; gamma: number } | null = null;
let listening = false;
let gotReading = false;

function screenAngle(): number {
  const a = typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : (window as unknown as { orientation?: number }).orientation ?? 0;
  return ((a % 360) + 360) % 360;
}

function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return;
  gotReading = true;
  if (!base) base = { beta: e.beta, gamma: e.gamma };
  let dBeta = e.beta - base.beta;
  let dGamma = e.gamma - base.gamma;
  /* Gamma flips when the phone passes upright; a jump that big is the flip,
     not a real tilt, so start again from here. */
  if (Math.abs(dGamma) > 60 || Math.abs(dBeta) > 90) {
    base = { beta: e.beta, gamma: e.gamma };
    dBeta = 0;
    dGamma = 0;
  }
  base.beta += dBeta * RECENTRE;
  base.gamma += dGamma * RECENTRE;

  /* In the phone's own frame: beta rising brings the top edge toward the
     reader, gamma rising sends the right edge away. Turn that into the
     screen's frame, which rotates with the phone in landscape. */
  const devTop = -dBeta;
  const devRight = dGamma;
  const angle = screenAngle();
  let t: DeviceTilt;
  if (angle === 90) t = { topAway: devRight, rightAway: -devTop };
  else if (angle === 270) t = { topAway: -devRight, rightAway: devTop };
  else if (angle === 180) t = { topAway: -devTop, rightAway: -devRight };
  else t = { topAway: devTop, rightAway: devRight };
  deviceListeners.forEach((fn) => fn(t));
}

function startListening() {
  if (listening) return;
  listening = true;
  base = null;
  window.addEventListener('deviceorientation', onOrientation);
}

type PermissionedDOE = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

/* Android sends the tilt straight away. iPhones and iPads (and some newer
   desktop browsers) send nothing until the page asks, and the page may only
   ask from a tap. So listen at once, and if nothing has arrived by the first
   tap that is not on a link, button or field, ask then, once. A tap on a link
   is left alone so the prompt never sits on top of WhatsApp opening. */
let permissionArmed = false;
function armDevicePermission() {
  const DOE = (typeof window !== 'undefined' ? window.DeviceOrientationEvent : undefined) as PermissionedDOE | undefined;
  if (!DOE) return;
  startListening();
  if (typeof DOE.requestPermission !== 'function' || permissionArmed) return;
  permissionArmed = true;
  try {
    if (sessionStorage.getItem('preqal-tilt') === 'denied') return;
  } catch {
    /* storage unavailable: ask anyway */
  }
  const ask = (ev: Event) => {
    if (gotReading) {
      document.removeEventListener('click', ask, true);
      return;
    }
    const target = ev.target as Element | null;
    if (target?.closest?.('a, button, input, select, textarea, label, [role="button"]')) return;
    document.removeEventListener('click', ask, true);
    DOE.requestPermission!()
      .then((state) => {
        try {
          sessionStorage.setItem('preqal-tilt', state);
        } catch {
          /* ignore */
        }
      })
      .catch(() => {
        /* not allowed from this tap; the card stays still */
      });
  };
  document.addEventListener('click', ask, true);
}

const canHover = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

const TiltCard: React.FC<{
  /** Classes for the card: size and aspect ratio. It is always clipped to
      the house 24px corner. */
  className?: string;
  children: React.ReactNode;
}> = ({ className, children }) => {
  const prefersReduced = useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const lift = useMotionValue(0);
  const rotateX = useSpring(rx, tiltSpring);
  const rotateY = useSpring(ry, tiltSpring);
  const liftS = useSpring(lift, liftSpring);

  const y = useTransform(liftS, [0, 1], [0, -8]);
  const scale = useTransform(liftS, [0, 1], [1, 1.025]);
  /* The house photo shadow at rest. Lifted, it grows longer and softer, and it
     shifts with the lean: the side that sinks casts less, the side that rises
     casts more. */
  const boxShadow = useTransform([liftS, rotateX, rotateY] as const, ([l, x, yv]: number[]) => {
    const dx = 12 + 10 * l - yv * 0.9;
    const dy = 14 + 16 * l + x * 0.9;
    const blur = 32 + 18 * l;
    const a = 0.55 + 0.15 * l;
    return `${dx.toFixed(1)}px ${dy.toFixed(1)}px ${blur.toFixed(1)}px rgba(163,177,198,${a.toFixed(2)}), -6px -6px 20px rgba(255,255,255,0.9)`;
  });

  /* Phones and tablets: lean against the device's tilt. */
  useEffect(() => {
    if (prefersReduced || canHover()) return;
    const onTilt = (t: DeviceTilt) => {
      const clamp = (v: number) => Math.max(-MAX_TILT_DEVICE, Math.min(MAX_TILT_DEVICE, v * DEVICE_GAIN));
      rx.set(clamp(t.topAway));
      ry.set(clamp(t.rightAway));
    };
    deviceListeners.add(onTilt);
    armDevicePermission();
    return () => {
      deviceListeners.delete(onTilt);
      rx.set(0);
      ry.set(0);
    };
  }, [prefersReduced, rx, ry]);

  const still = !!prefersReduced;

  const cardRef = useRef<HTMLDivElement>(null);

  const onPointerMove = (e: React.PointerEvent) => {
    const frame = frameRef.current;
    const card = cardRef.current;
    if (still || e.pointerType === 'touch' || !frame || !card) return;
    /* Measured from the still frame plus the card's untransformed box, never
       from the card's own on-screen rect, which changes as it leans. */
    const f = frame.getBoundingClientRect();
    /* The deck's fit ladder can scale a whole slide, so layout pixels
       (offset*) and screen pixels (the rect) differ by that scale. */
    const k = frame.offsetWidth ? f.width / frame.offsetWidth : 1;
    const left = f.left + card.offsetLeft * k;
    const top = f.top + card.offsetTop * k;
    const nx = (e.clientX - left) / (card.offsetWidth * k) - 0.5; // -0.5 left … 0.5 right
    const ny = (e.clientY - top) / (card.offsetHeight * k) - 0.5; // -0.5 top … 0.5 bottom
    /* The point under the pointer sinks: positive rotateX sends the top edge
       away, positive rotateY sends the right edge away. */
    rx.set(-ny * 2 * MAX_TILT);
    ry.set(nx * 2 * MAX_TILT);
  };
  const onPointerEnter = (e: React.PointerEvent) => {
    if (still || e.pointerType === 'touch') return;
    lift.set(1);
    onPointerMove(e);
  };
  const onPointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    lift.set(0);
    rx.set(0);
    ry.set(0);
  };

  /* The card is the photo frame itself, so its shadow hugs the photo at every
     width. On a narrow window the hero banner is held to a short height and
     comes out narrower than its column; a wrapper around it would show as an
     empty panel beside the photo. overflow: hidden clips the photo to the
     rounded corners but never the card's own shadow. */
  return (
    <div ref={frameRef} data-tilt-frame className="relative">
      <motion.div
        ref={cardRef}
        data-tilt-card
        className={`relative overflow-hidden rounded-3xl ${className ?? ''}`}
        onPointerEnter={onPointerEnter}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={
          still
            ? { boxShadow: REST_SHADOW }
            : { rotateX, rotateY, y, scale, boxShadow, transformPerspective: 900 }
        }
      >
        {children}
      </motion.div>
    </div>
  );
};

export default TiltCard;

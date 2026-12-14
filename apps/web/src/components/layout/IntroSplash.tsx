'use client';

import { useEffect, useRef, useState } from 'react';

/** Shown once per browser session (the app shows it on every cold start). */
export const INTRO_SEEN_KEY = 'ym_intro_seen';
/** Runs before first paint: a visitor who already saw the intro this session never sees it flash. */
export const INTRO_SKIP_SCRIPT = `try{if(sessionStorage.getItem('${INTRO_SEEN_KEY}'))document.documentElement.classList.add('ym-intro-seen')}catch(e){}`;

/** Same timing as the app's LaunchScreen (apps/mobile/src/components/LaunchScreen.tsx). */
const MIN_MS = 1500;
const FADE_MS = 450;
const ICON_SIZE = 36;
const ICON_GAP = 8;
/** How long one icon takes from the screen edge to the logo. */
const SIDE_MS = 2700;

/** The app's thin brand-blue category icons, in the app's order (public/intro-icons). */
const ICONS = [
  'cellphone',
  'tshirt-crew',
  'shoe-sneaker',
  'sofa',
  'headphones',
  'lipstick',
  'gift',
  'fridge',
  'watch',
  'toy-brick',
  'bag-suitcase',
  'pot-mix',
  'tennis-ball',
  'lightbulb',
  'baby-bottle',
  'pencil',
  'guitar-acoustic',
  'car',
  'paw',
  'party-popper',
  'bed',
  'wrench',
  'toolbox',
  'palette',
  'flower',
  'sprout',
  'bathtub',
  'bucket',
  'temple-hindu',
  'shopping',
  'camera',
  'gamepad-variant',
  'coffee',
  'umbrella',
  'basket',
].map((name) => `/intro-icons/${name}.png`);

/** Deterministic pseudo-random (same seed as the app). */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * The website's opening animation, matching the app: the YouMart logo in the centre with a steady
 * line of category icons gliding one by one from left to right just below it, then the tagline.
 * Once per session; click or any key skips it; with "reduce motion" the icons glide without the bob.
 */
export function IntroSplash() {
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);
  const icons = useRef<(HTMLImageElement | null)[]>([]);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // private mode: it simply plays again next visit
    }
    setLeaving(true);
    window.setTimeout(() => setGone(true), FADE_MS);
  };

  useEffect(() => {
    if (document.documentElement.classList.contains('ym-intro-seen')) {
      setGone(true);
      return;
    }
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.classList.add('ym-intro-playing');
    const timer = window.setTimeout(finish, MIN_MS);
    const onKey = () => finish();
    window.addEventListener('keydown', onKey);
    // A tap anywhere skips it too.
    window.addEventListener('pointerdown', onKey);

    // The flow (same maths as the app): steady speed, icons ICON_GAP apart, the line already full
    // on both sides of the logo at the start.
    const width = window.innerWidth;
    const plate = Math.min(width * 0.46, 190);
    const side = width / 2 - plate * 0.42 + ICON_SIZE;
    const speed = side / SIDE_MS;
    const gapMs = Math.round((ICON_SIZE + ICON_GAP) / speed);
    const crossMs = Math.round((width + ICON_SIZE * 2) / speed);
    const cycleMs = Math.max(ICONS.length * gapMs, crossMs + gapMs);
    const r = rng(20261015);
    const parts = ICONS.map((_, i) => ({
      delay: (i * gapMs - crossMs + cycleMs) % cycleMs,
      phase: r() * Math.PI * 2,
    }));
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const clock = (now - start) % cycleMs;
      parts.forEach((p, i) => {
        const el = icons.current[i];
        if (!el) return;
        const local = (clock - p.delay + cycleMs) % cycleMs;
        if (local >= crossMs) {
          el.style.opacity = '0';
          return;
        }
        const v = local / crossMs;
        const cx = -ICON_SIZE + (width + ICON_SIZE * 2) * v;
        const edge = Math.min(1, (cx + ICON_SIZE / 2) / 24, (width - cx + ICON_SIZE / 2) / 24);
        const bob = calm ? 0 : Math.sin(v * Math.PI * 6 + p.phase) * 2.5;
        el.style.opacity = String(Math.max(0, edge));
        el.style.transform = `translate(${cx - ICON_SIZE / 2}px, ${bob - ICON_SIZE / 2}px)`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onKey);
      document.documentElement.classList.remove('ym-intro-playing');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on load
  }, []);

  useEffect(() => {
    if (gone) document.documentElement.classList.remove('ym-intro-playing');
  }, [gone]);

  if (gone) return null;

  return (
    <div
      id="ym-intro"
      role="presentation"
      onClick={finish}
      className={`ym-intro${leaving ? ' ym-intro--leaving' : ''}`}
    >
      <div className="ym-intro__halo" />
      <div className="ym-intro__center">
        <div className="ym-intro__glow" />
        <div className="ym-intro__plate">
          {/* eslint-disable-next-line @next/next/no-img-element -- must paint before hydration */}
          <img src="/logo.png" alt="YouMart" className="ym-intro__logo" />
        </div>
      </div>
      <div className="ym-intro__line" aria-hidden="true">
        {ICONS.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- tiny local icons, animated by hand
          <img
            key={src}
            src={src}
            alt=""
            ref={(el) => {
              icons.current[i] = el;
            }}
            className="ym-intro__icon"
          />
        ))}
      </div>
      <p className="ym-intro__tagline">
        Shop Easy, Live Better
        <span className="ym-intro__bar" />
      </p>
    </div>
  );
}

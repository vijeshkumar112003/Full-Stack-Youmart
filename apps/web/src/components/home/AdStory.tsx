'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Volume2, VolumeX, X } from 'lucide-react';
import type { LiveAd } from '@youmart/shared-client';
import { adLayoutAt, adUrl, safeAdLink } from '@/lib/ads';

/** How long each photo stays (a video plays again and again until closed). */
const PHOTO_MS = 5000;

/**
 * An ad opened like an Instagram story: full screen on black, a progress bar per photo at the top,
 * tap right / left for next / previous, hold to pause, the brand + headline + Visit at the bottom.
 * Shape: a PORTRAIT photo / video fills a phone screen (desktop: centred, black left and right);
 * a LANDSCAPE one fits the width (phone: black above and below).
 */
export function AdStory({ ad, start = 0, onClose }: { ad: LiveAd; start?: number; onClose: () => void }) {
  const count = ad.media.length;
  const [index, setIndex] = useState(Math.min(start, count - 1));
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const holdRef = useRef<number | null>(null);
  const heldRef = useRef(false);
  const video = ad.kind === 'VIDEO';
  const link = safeAdLink(ad);
  const portrait = adLayoutAt(ad, index) === 'PORTRAIT';

  const next = useCallback(() => {
    setProgress(0);
    setIndex((i) => {
      if (i + 1 >= count) {
        onClose();
        return i;
      }
      return i + 1;
    });
  }, [count, onClose]);
  const prev = useCallback(() => {
    setProgress(0);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  // Photos: fill the bar over PHOTO_MS, then move on (paused while held).
  useEffect(() => {
    if (video || paused) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setProgress((p) => {
        const n = p + dt / PHOTO_MS;
        if (n >= 1) {
          window.setTimeout(next, 0);
          return 1;
        }
        return n;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, paused, video, next]);

  // Video: play / pause with the hold.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else void v.play().catch(() => {
      // The browser refused sound without a tap: play muted instead.
      v.muted = true;
      setMuted(true);
      void v.play().catch(() => undefined);
    });
  }, [paused, index]);

  // Keyboard, and no page scrolling behind the story.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (video) return;
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [next, prev, onClose, video]);

  // Tap = next / previous; press and hold = pause (like Instagram).
  const down = () => {
    heldRef.current = false;
    holdRef.current = window.setTimeout(() => {
      heldRef.current = true;
      setPaused(true);
    }, 220);
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdRef.current) window.clearTimeout(holdRef.current);
    if (heldRef.current) {
      setPaused(false);
      return;
    }
    // A video plays on until it is closed with X.
    if (video) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else next();
  };

  // Portrait fills a portrait (phone) screen; on a wide screen it sits centred, black both sides.
  const fit = portrait ? 'object-contain portrait:object-cover' : 'object-contain';
  const src = adUrl(ad.media[index] ?? '');

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={ad.house ? 'YouMart video' : `Ad from ${ad.advertiserName}`} className="fixed inset-0 z-[200] bg-black font-ui text-white">
      {/* The media, edge to edge on black. */}
      <div className="absolute inset-0 touch-none select-none" onPointerDown={down} onPointerUp={up} onPointerCancel={() => setPaused(false)}>
        {video ? (
          <video
            key={src}
            ref={videoRef}
            src={src}
            autoPlay
            playsInline
            muted={muted}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration) setProgress(v.currentTime / v.duration);
            }}
            loop
            className={`absolute inset-0 size-full ${fit}`}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt={ad.headline} draggable={false} className={`absolute inset-0 size-full ${fit}`} />
        )}
      </div>

      {/* Top: progress bars + who it's from + sound + close. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent px-[12px] pb-[28px] pt-[calc(10px+env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-[640px] gap-[4px]">
          {ad.media.map((m, i) => (
            <span key={`${m}-${i}`} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
              <span
                className="block h-full rounded-full bg-white"
                style={{ width: `${i < index ? 100 : i === index ? Math.round(progress * 100) : 0}%` }}
              />
            </span>
          ))}
        </div>
        <div className="pointer-events-auto mx-auto mt-[10px] flex max-w-[640px] items-center gap-[8px]">
          <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-white text-[15px] font-bold uppercase text-brand ring-2 ring-[#ffd814]">
            {ad.advertiserName.slice(0, 1)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold">{ad.advertiserName}</span>
            {ad.house ? null : <span className="block text-[11.5px] text-white/75">Sponsored</span>}
          </span>
          {video ? (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Turn sound on' : 'Mute'}
              className="flex size-[36px] items-center justify-center rounded-full bg-black/35 hover:bg-black/55"
            >
              {muted ? <VolumeX aria-hidden="true" className="size-[18px]" /> : <Volume2 aria-hidden="true" className="size-[18px]" />}
            </button>
          ) : null}
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-[36px] items-center justify-center rounded-full bg-black/35 hover:bg-black/55">
            <X aria-hidden="true" className="size-[20px]" />
          </button>
        </div>
      </div>

      {/* Bottom: headline, line, Visit. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-[16px] pb-[calc(18px+env(safe-area-inset-bottom))] pt-[48px]">
        <div className="mx-auto max-w-[640px]">
          <p className="text-[18px] font-bold leading-[1.3]">{ad.headline}</p>
          {ad.caption ? <p className="mt-[4px] text-[14px] leading-[1.45] text-white/85">{ad.caption}</p> : null}
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="pointer-events-auto mt-[12px] flex h-[46px] w-full items-center justify-center gap-[8px] rounded-[14px] bg-white text-[15px] font-bold text-heading sm:w-[260px]"
            >
              Visit <ExternalLink aria-hidden="true" className="size-[16px]" />
            </a>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

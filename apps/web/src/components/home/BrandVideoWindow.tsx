'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play, Volume2, VolumeX, X } from 'lucide-react';
import { adLayoutAt, adUrl, safeAdLink, useLiveAds } from '@/lib/ads';
import { AdStory } from './AdStory';

const HIDE_KEY = 'ym:video-hidden';

/**
 * Home on the website: the video running now - a paid video ad while one is live, otherwise the
 * default video set in Admin -> Advertisements - playing muted in a loop in a floating window in
 * the bottom corner. Closing it hides it for the rest of the day.
 *
 * Phones: once the shopper scrolls (or after 8 seconds), the window shrinks to a small round play bubble, so it
 * never sits on top of the category tiles and product cards (a tap there used to land on the video
 * instead). Tapping the bubble opens the video again.
 */
export function BrandVideoWindow() {
  const { video: ad } = useLiveAds();
  const [hidden, setHidden] = useState(true);
  const [muted, setMuted] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [story, setStory] = useState(false);
  const videoEl = useRef<HTMLVideoElement>(null);
  const today = new Date().toDateString();

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(HIDE_KEY) === today);
    } catch {
      setHidden(false);
    }
  }, [today]);

  // Phones only (below the desktop breakpoint): collapse to the bubble when the page scrolls, or
  // after a few seconds of playing - whichever comes first - so it doesn't keep covering the page.
  useEffect(() => {
    if (collapsed) return;
    const phone = window.matchMedia('(max-width: 1024px)');
    if (!phone.matches) return;
    const onScroll = () => {
      if (window.scrollY > 40) setCollapsed(true);
    };
    const timer = window.setTimeout(() => setCollapsed(true), 8000);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [collapsed]);

  if (hidden || !ad?.media[0]) return null;
  const src = adUrl(ad.media[0]);
  const name = ad.house ? 'YouMart video' : 'Sponsored video';
  const linkProps = { target: '_blank', rel: ad.house ? 'noopener' : 'noopener noreferrer sponsored' };

  const close = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(HIDE_KEY, today);
    } catch {
      // ignore
    }
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    if (videoEl.current) videoEl.current.muted = next;
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label={`Play ${name}`}
        className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] right-[12px] z-[45] flex size-[52px] items-center justify-center rounded-full bg-brand text-white shadow-[0_10px_26px_rgba(1,66,170,0.4)] ring-[3px] ring-white lg:hidden"
      >
        <Play aria-hidden="true" className="ml-[2px] size-[22px] fill-current" />
      </button>
    );
  }

  const link = safeAdLink(ad);
  // The video plays in its own shape: a wide window for landscape.
  const wide = adLayoutAt(ad, 0) === 'LANDSCAPE';

  return (
    <aside
      aria-label={name}
      className={`fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-[12px] z-[45] overflow-hidden rounded-[16px] bg-black font-ui shadow-[0_18px_48px_rgba(15,23,42,0.4)] ring-1 ring-black/10 lg:bottom-[24px] lg:right-[24px] lg:z-[70] ${wide ? 'w-[236px] lg:w-[320px]' : 'w-[128px] lg:w-[172px]'}`}
    >
      <div className={`relative ${wide ? 'aspect-video' : 'aspect-[9/16]'}`}>
        <video ref={videoEl} src={src} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" />
        {/* Tap the video: it opens full screen, like a story (with sound). */}
        <button type="button" aria-label="Watch full screen" onClick={() => setStory(true)} className="absolute inset-0" />
        <div className="absolute inset-x-0 top-0 flex justify-between p-[8px]">
          {ad.house ? (
            <span />
          ) : (
            <span className="rounded-[8px] bg-black/55 px-[8px] py-[2px] text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white">Sponsored</span>
          )}
          <button type="button" onClick={close} aria-label="Close video" className="flex size-[26px] items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75">
            <X aria-hidden="true" className="size-[14px]" />
          </button>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'Turn sound on' : 'Mute'}
          className="absolute bottom-[8px] right-[8px] flex size-[30px] items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75"
        >
          {muted ? <VolumeX aria-hidden="true" className="size-[15px]" /> : <Volume2 aria-hidden="true" className="size-[15px]" />}
        </button>
      </div>
      {/* Phone: the app's compact blue bar - who it's from + a yellow Visit pill. */}
      {link ? (
        <a href={link} {...linkProps} className="flex items-center justify-between gap-[6px] bg-brand px-[10px] py-[7px] lg:hidden">
          <span className="truncate text-[12.5px] font-bold uppercase text-white">{ad.advertiserName}</span>
          <span className="shrink-0 rounded-[6px] bg-[#ffd814] px-[8px] py-[2px] text-[11.5px] font-bold text-heading">Visit</span>
        </a>
      ) : null}
      <div className="hidden bg-white px-[10px] py-[8px] lg:block">
        <p className="truncate text-[12px] font-semibold text-heading">{ad.advertiserName}</p>
        <p className="truncate text-[11.5px] text-ink-muted">{ad.headline}</p>
        {link ? (
          <a href={link} {...linkProps} className="mt-[6px] flex items-center justify-center gap-[6px] rounded-[8px] bg-brand py-[6px] text-[12.5px] font-semibold text-white">
            Visit <ExternalLink aria-hidden="true" className="size-[13px]" />
          </a>
        ) : null}
      </div>
      {story ? <AdStory ad={ad} onClose={() => setStory(false)} /> : null}
    </aside>
  );
}

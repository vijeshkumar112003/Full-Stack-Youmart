'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Volume2, VolumeX, X } from 'lucide-react';
import { adLayoutAt, adUrl, safeAdLink, useLiveAds } from '@/lib/ads';
import { AdStory } from './AdStory';

const HIDE_KEY = 'ym:video-hidden';

/**
 * Home on the website: the video running now - a paid video ad while one is live, otherwise the
 * default video set in Admin -> Advertisements - playing muted in a loop in a floating window in
 * the bottom corner. Closing it hides it for the rest of the day.
 * It keeps playing until the shopper closes it.
 */
export function BrandVideoWindow() {
  const { video: ad } = useLiveAds();
  const [hidden, setHidden] = useState(true);
  const [muted, setMuted] = useState(true);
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

  // Phones pause a video when the browser is left or another one takes over: carry on playing. If
  // the browser refuses sound without a tap, play on muted.
  const keepPlaying = useCallback(() => {
    const v = videoEl.current;
    if (!v || !v.paused || document.hidden) return;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => undefined);
    });
  }, []);
  useEffect(() => {
    document.addEventListener('visibilitychange', keepPlaying);
    window.addEventListener('pageshow', keepPlaying);
    return () => {
      document.removeEventListener('visibilitychange', keepPlaying);
      window.removeEventListener('pageshow', keepPlaying);
    };
  }, [keepPlaying]);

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

  // Full screen has its own sound: silence the small window so they don't talk over each other.
  const openStory = () => {
    if (videoEl.current) videoEl.current.muted = true;
    setMuted(true);
    setStory(true);
  };

  const link = safeAdLink(ad);
  // The video plays in its own shape: a wide window for landscape.
  const wide = adLayoutAt(ad, 0) === 'LANDSCAPE';

  return (
    <aside
      aria-label={name}
      className={`fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-[12px] z-[45] overflow-hidden rounded-[16px] bg-black font-ui shadow-[0_18px_48px_rgba(15,23,42,0.4)] ring-1 ring-black/10 lg:bottom-[24px] lg:right-[24px] lg:z-[70] ${wide ? 'w-[236px] lg:w-[320px]' : 'w-[128px] lg:w-[172px]'}`}
    >
      <div className={`relative ${wide ? 'aspect-video' : 'aspect-[9/16]'}`}>
        <video ref={videoEl} src={src} autoPlay muted loop playsInline onPause={keepPlaying} className="absolute inset-0 size-full object-cover" />
        {/* Tap the video: it opens full screen, like a story (with sound). */}
        <button type="button" aria-label="Watch full screen" onClick={openStory} className="absolute inset-0" />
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

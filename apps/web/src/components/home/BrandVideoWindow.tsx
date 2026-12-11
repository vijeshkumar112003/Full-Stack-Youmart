'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Play, ShoppingBag, Volume2, VolumeX, X } from 'lucide-react';
import { todaysVideo } from '@youmart/shared-client';
import { adLayoutAt, adUrl, safeAdLink, useLiveAds } from '@/lib/ads';
import { AdStory } from './AdStory';

const HIDE_KEY = 'ym:video-hidden';

/**
 * v1.18 / v1.19 Home on the website: today's brand video (the brand's own YouTube Short, through
 * YouTube's embedded player) or a paid video ad, playing muted in a loop in a floating portrait
 * window in the bottom corner. Closing it hides it for the rest of the day.
 *
 * Phones: once the shopper scrolls (or after 8 seconds), the window shrinks to a small round play bubble, so it
 * never sits on top of the category tiles and product cards (a tap there used to land on the video
 * instead). Tapping the bubble opens the video again.
 */
export function BrandVideoWindow() {
  const youtube = useMemo(() => todaysVideo(), []);
  const { video: ad } = useLiveAds();
  const [hidden, setHidden] = useState(true);
  const [muted, setMuted] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [story, setStory] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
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

  const source = ad?.media[0] ? { kind: 'ad' as const, src: adUrl(ad.media[0]) } : youtube ? { kind: 'yt' as const, id: youtube.youtubeId } : null;
  if (hidden || !source) return null;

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
    if (source.kind === 'ad' && videoEl.current) videoEl.current.muted = next;
    if (source.kind === 'yt') {
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: next ? 'mute' : 'unMute', args: [] }),
        'https://www.youtube-nocookie.com',
      );
    }
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label={ad ? 'Play sponsored video' : 'Play brand video'}
        className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] right-[12px] z-[45] flex size-[52px] items-center justify-center rounded-full bg-brand text-white shadow-[0_10px_26px_rgba(1,66,170,0.4)] ring-[3px] ring-white lg:hidden"
      >
        <Play aria-hidden="true" className="ml-[2px] size-[22px] fill-current" />
      </button>
    );
  }

  const link = ad ? safeAdLink(ad) : null;
  const shop = !ad && youtube ? `/search?${new URLSearchParams({ q: youtube.brand, brand: youtube.brand }).toString()}` : null;
  const label = ad ? ad.advertiserName : youtube?.brand;
  // A video ad plays in the shape the advertiser picked: a wide window for landscape.
  const wide = source.kind === 'ad' && ad ? adLayoutAt(ad, 0) === 'LANDSCAPE' : false;
  const caption = ad ? ad.headline : youtube?.title;

  return (
    <aside
      aria-label={ad ? 'Sponsored video' : 'Brand video'}
      className={`fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-[12px] z-[45] overflow-hidden rounded-[16px] bg-black font-ui shadow-[0_18px_48px_rgba(15,23,42,0.4)] ring-1 ring-black/10 lg:bottom-[24px] lg:right-[24px] lg:z-[70] ${wide ? 'w-[236px] lg:w-[320px]' : 'w-[128px] lg:w-[172px]'}`}
    >
      <div className={`relative ${wide ? 'aspect-video' : 'aspect-[9/16]'}`}>
        {source.kind === 'ad' ? (
          <>
            <video ref={videoEl} src={source.src} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" />
            {/* Tap the video ad: it opens full screen, like a story (with sound). */}
            <button type="button" aria-label="Watch full screen" onClick={() => setStory(true)} className="absolute inset-0" />
          </>
        ) : (
          <iframe
            ref={frame}
            title={caption ?? 'Brand video'}
            src={`https://www.youtube-nocookie.com/embed/${source.id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${source.id}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1`}
            allow="autoplay; encrypted-media; picture-in-picture"
            className="pointer-events-none absolute inset-0 size-full scale-[1.02] border-0"
          />
        )}
        <div className="absolute inset-x-0 top-0 flex justify-between p-[8px]">
          <span className="rounded-[8px] bg-black/55 px-[8px] py-[2px] text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white">
            {ad ? 'Sponsored' : 'Brand video'}
          </span>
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
      {/* Phone: the app's compact blue bar - brand name + a yellow Shop pill. */}
      {shop || link ? (
        <a
          href={shop ?? link ?? '#'}
          {...(shop ? {} : { target: '_blank', rel: 'noopener noreferrer sponsored' })}
          className="flex items-center justify-between gap-[6px] bg-brand px-[10px] py-[7px] lg:hidden"
        >
          <span className="truncate text-[12.5px] font-bold uppercase text-white">{shop ? youtube?.brand : label}</span>
          <span className="shrink-0 rounded-[6px] bg-[#ffd814] px-[8px] py-[2px] text-[11.5px] font-bold text-heading">{shop ? 'Shop' : 'Visit'}</span>
        </a>
      ) : null}
      <div className="hidden bg-white px-[10px] py-[8px] lg:block">
        <p className="truncate text-[12px] font-semibold text-heading">{label}</p>
        <p className="truncate text-[11.5px] text-ink-muted">{caption}</p>
        {shop ? (
          <a href={shop} className="mt-[6px] flex items-center justify-center gap-[6px] rounded-[8px] bg-brand py-[6px] text-[12.5px] font-semibold text-white">
            <ShoppingBag aria-hidden="true" className="size-[13px]" /> Shop {youtube?.brand}
          </a>
        ) : link ? (
          <a href={link} target="_blank" rel="noopener noreferrer sponsored" className="mt-[6px] flex items-center justify-center gap-[6px] rounded-[8px] bg-brand py-[6px] text-[12.5px] font-semibold text-white">
            Visit <ExternalLink aria-hidden="true" className="size-[13px]" />
          </a>
        ) : null}
      </div>
      {story && ad ? <AdStory ad={ad} onClose={() => setStory(false)} /> : null}
    </aside>
  );
}

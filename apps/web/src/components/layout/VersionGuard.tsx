'use client';

import { useEffect } from 'react';

// Keeps an open tab working after youmart.in is updated. Phones keep tabs alive for days; once a
// new version is deployed, that old page's in-place navigation asks the new server for pages and
// script files from the old build - taps did nothing, or a "client-side exception" appeared, until
// the shopper reloaded. Now:
//  - the page checks /version.txt (written by each production build) when the tab comes back and
//    every few minutes; once it's out of date, the next tap on a link loads that page in full
//    (the new version) instead of an in-place jump;
//  - a script that fails to load because of an update reloads the page once, instead of crashing.

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? '';
const CHECK_EVERY_MS = 5 * 60 * 1000;
const RELOAD_KEY = 'ym.versionReload';

export function VersionGuard() {
  useEffect(() => {
    if (!BUILD) return; // local development: no version stamp
    let stale = false;

    const check = async () => {
      try {
        const res = await fetch(`/version.txt?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const live = (await res.text()).trim();
        if (live && live !== BUILD) stale = true;
      } catch {
        // offline: try again later
      }
    };

    // Out of date: a tap on an internal link becomes a full page load of the new version.
    const onClick = (e: MouseEvent) => {
      if (!stale || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      window.location.assign(url.href);
    };

    // A script from the old build is gone: reload once (not in a loop).
    const reloadOnce = (message: string) => {
      if (!/ChunkLoadError|Loading chunk|Loading CSS chunk|dynamically imported module/i.test(message)) return;
      const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
    };
    const onError = (e: ErrorEvent) => reloadOnce(`${e.message} ${(e.error as Error | undefined)?.name ?? ''}`);
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason as { name?: string; message?: string } | undefined;
      reloadOnce(`${r?.name ?? ''} ${r?.message ?? String(e.reason)}`);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };

    document.addEventListener('click', onClick, true);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    void check();
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}

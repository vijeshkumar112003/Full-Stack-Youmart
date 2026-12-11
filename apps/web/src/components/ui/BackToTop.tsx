'use client';

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/**
 * "Back to top" for long listings: appears once the shopper has scrolled well down and takes
 * them back to the top of the page (the category's title, brands and filters). Centred at the
 * bottom - above the phone's tab bar - so it never covers the brand-video bubble on the right.
 */
export function BackToTop({ after = 900 }: { after?: number }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > after);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [after]);

  return (
    <button
      type="button"
      onClick={() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }}
      aria-label="Back to top"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className={`fixed bottom-[calc(84px+env(safe-area-inset-bottom))] left-1/2 z-[45] flex size-[44px] -translate-x-1/2 items-center justify-center rounded-full border border-brand-popup-border bg-white text-brand shadow-[0_6px_18px_rgba(1,66,170,0.22)] transition-all duration-200 lg:bottom-[28px] ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-[12px] opacity-0'
      }`}
    >
      <ArrowUp aria-hidden="true" className="size-[20px]" strokeWidth={2.5} />
    </button>
  );
}

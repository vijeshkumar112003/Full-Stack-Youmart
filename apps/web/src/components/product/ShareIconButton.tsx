'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

/**
 * Phones: the app's round share button on the product photo. Opens the phone's own share sheet
 * (WhatsApp, Instagram...) where the browser has one; otherwise copies the page link.
 */
export function ShareIconButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closed without sharing - nothing to do.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked - nothing more we can do quietly.
    }
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={copied ? 'Link copied' : `Share ${title}`}
      title={copied ? 'Link copied' : 'Share'}
      className="flex size-[34px] items-center justify-center rounded-full bg-white/90 text-brand shadow-[0_1px_4px_rgba(0,0,0,0.15)] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {copied ? (
        <Check aria-hidden="true" className="size-[17px]" strokeWidth={2.5} />
      ) : (
        <Share2 aria-hidden="true" className="size-[17px]" />
      )}
    </button>
  );
}

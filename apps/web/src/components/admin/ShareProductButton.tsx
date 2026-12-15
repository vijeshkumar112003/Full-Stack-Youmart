'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { sharePictureUrl } from '@youmart/shared-client';
import { api } from '@/lib/api';

/** "storage_gb" -> "Storage gb"; "color" -> "Color". */
function label(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The variant the customer bought, e.g. "Color: Red, Size: M" (empty when it has no options). */
function variantText(attributes: Record<string, unknown> | undefined): string {
  if (!attributes) return '';
  return Object.entries(attributes)
    .filter(([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
    .map(([k, v]) => `${label(k)}: ${String(v)}`)
    .join(', ');
}

/**
 * Shares one ordered product as its photo + name + variant + specifications - no link.
 * Phones (and Windows/Mac Chrome) open the share sheet with the picture attached; where a
 * browser can't share files the text is shared alone, and failing that copied.
 */
export function ShareProductButton({
  slug,
  title,
  skuId,
  imageUrl,
  quantity,
}: {
  slug: string | null;
  title: string;
  skuId: string;
  imageUrl: string | null;
  quantity?: number;
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'copied'>('idle');

  const share = async () => {
    setState('busy');
    try {
      const product = slug ? await api.catalog.getProduct(slug).catch(() => null) : null;
      const sku = product?.skus.find((s) => s.id === skuId);
      const variant = variantText(sku?.attributes);
      const specs = (product?.specifications ?? [])
        .filter((s) => s.value)
        .slice(0, 15)
        .map((s) => `• ${s.label}: ${s.value}${s.unit ? ` ${s.unit}` : ''}`);
      const text = [
        `*${product?.title ?? title}*`,
        variant && `Variant: ${variant}`,
        sku?.skuCode && `SKU: ${sku.skuCode}`,
        quantity && quantity > 1 ? `Quantity: ${quantity}` : '',
        specs.length ? `\nSpecifications:\n${specs.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const photo = product?.images[0]?.url ?? imageUrl;
      let file: File | null = null;
      if (photo) {
        // Our own JPEG copy (same site, and WhatsApp takes JPEG better than WebP).
        const blob = await fetch(sharePictureUrl(window.location.origin, photo))
          .then((r) => (r.ok ? r.blob() : null))
          .catch(() => null);
        if (blob) file = new File([blob], `${(product?.slug ?? 'product').slice(0, 60)}.jpg`, { type: 'image/jpeg' });
      }

      if (typeof navigator.share === 'function') {
        const withFile = file ? { text, files: [file] } : null;
        try {
          if (withFile && navigator.canShare?.(withFile)) await navigator.share(withFile);
          else await navigator.share({ text });
          setState('idle');
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            setState('idle');
            return;
          }
        }
      }
      await navigator.clipboard.writeText(text);
      setState('copied');
      setTimeout(() => setState('idle'), 1800);
    } catch {
      setState('idle');
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void share();
      }}
      disabled={state === 'busy'}
      aria-label={state === 'copied' ? 'Details copied' : `Share ${title}`}
      title={state === 'copied' ? 'Details copied' : 'Share photo and details'}
      className="inline-flex h-[34px] items-center gap-[6px] rounded-[9px] border border-[#dfe5f0] bg-white px-[10px] text-[13px] font-semibold text-[#0142aa] hover:bg-[#f3f6fc] disabled:opacity-60"
    >
      {state === 'copied' ? (
        <Check aria-hidden="true" className="size-[15px]" strokeWidth={2.5} />
      ) : (
        <Share2 aria-hidden="true" className={`size-[15px] ${state === 'busy' ? 'animate-pulse' : ''}`} />
      )}
      {state === 'copied' ? 'Copied' : 'Share'}
    </button>
  );
}

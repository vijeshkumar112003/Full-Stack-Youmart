'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, Clock, ImageOff, Loader2, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  discountPercent,
  formatMoney,
  loginHref,
  type Money,
  type ProductCardData,
  type WishlistItem,
} from '@youmart/shared-client';
import { AddToCartButton } from '@/components/product/AddToCartButton';
import { api } from '@/lib/api';
import { buyNowLine, useCart } from '@/lib/cart';
import { skipImageOptimizer } from '@/lib/images';
import { useWishlist } from '@/lib/wishlist';

// The app's Favourites tab (apps/mobile/src/components/WishlistList.tsx) for phones: "N saved
// items", a 3-column grid of saved cards (photo + % off + remove, name, price, when saved, Add |
// Buy now), and the "No saved items yet" empty state.

const rupees = (m: Money) => formatMoney(m).replace(/\.00$/, '');

function savedWhen(iso: string): string {
  const then = new Date(iso);
  const days = Math.floor((Date.now() - then.getTime()) / 86_400_000);
  if (Number.isNaN(days)) return 'Saved';
  if (days <= 0) return 'Saved today';
  if (days === 1) return 'Saved yesterday';
  if (days < 7) return `Saved ${days} days ago`;
  return `Saved ${then.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}

export function AppFavourites({ size = 'phone' }: { size?: 'phone' | 'desktop' }) {
  const d = size === 'desktop';
  const router = useRouter();
  const { view, mode, remove } = useWishlist();
  const { mode: cartMode } = useCart();
  const [images, setImages] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState<WishlistItem | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const items = view?.items ?? [];

  const idsKey = [...new Set(items.map((i) => i.productId))].sort().join(',');
  useEffect(() => {
    const missing = idsKey.split(',').filter((id) => id && !(id in images));
    if (missing.length === 0) return;
    api.catalog
      .productCards(missing)
      .then(({ items: cards }) =>
        setImages((prev) => {
          const next = { ...prev };
          for (const id of missing) next[id] = '';
          for (const c of cards) next[c.id] = c.imageUrl ?? '';
          return next;
        }),
      )
      .catch(() => undefined);
  }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps -- `images` is a cache

  if (mode === 'loading' && !view) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 aria-hidden="true" className="size-[28px] animate-spin text-brand" /></div>;
  }

  if (items.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center px-[24px] text-center ${d ? 'min-h-[420px] rounded-[28px] border border-brand-popup-border bg-white shadow-rail-card' : 'min-h-[42vh]'}`}>
        <span className={`flex items-center justify-center rounded-full bg-[#e8f1fb] ${d ? 'size-[96px]' : 'size-[72px]'}`}>
          <Bookmark aria-hidden="true" className="size-[40px] text-brand" strokeWidth={2} />
        </span>
        <p className={`font-ui font-bold text-black ${d ? 'mt-[18px] text-[22px]' : 'mt-[12px] text-[19px]'}`}>No saved items yet</p>
        <p className="mt-[8px] text-[15px] text-[#475569]">Tap the bookmark on any product to save it here.</p>
        <Link href="/" className={`rounded-[12px] bg-brand font-ui font-bold text-white ${d ? 'mt-[24px] px-[30px] py-[14px] text-[17px]' : 'mt-[16px] px-[24px] py-[11px] text-[15px]'}`}>
          Explore products
        </Link>
      </div>
    );
  }

  const buyNow = async (item: WishlistItem) => {
    if (!item.productSlug || !item.sellingPrice) return;
    if (cartMode !== 'account') return router.push(loginHref('/checkout'));
    setBuying(item.wishlistItemId);
    try {
      const id = await buyNowLine({
        skuId: item.skuId,
        productId: item.productId,
        productSlug: item.productSlug,
        title: item.title ?? 'Product',
        price: item.sellingPrice,
        ...(images[item.productId] ? { image: images[item.productId] } : {}),
      });
      if (id) router.push(`/checkout?buy=${id}`);
    } finally {
      setBuying(null);
    }
  };

  return (
    <div className={d ? 'font-ui' : 'px-[12px] pb-[16px] pt-[10px]'}>
      {d ? (
        <div className="relative mb-[18px] flex items-center gap-[16px] overflow-hidden rounded-[24px] border border-brand-popup-border bg-[linear-gradient(115deg,#ffffff_45%,#eaf1ff_100%)] px-[24px] py-[20px] shadow-rail-card">
          <span className="flex size-[56px] items-center justify-center rounded-[18px] bg-[linear-gradient(140deg,#0142aa,#3b82f6)] text-white shadow-[0_10px_20px_rgba(1,66,170,0.28)]">
            <Bookmark aria-hidden="true" className="size-[26px] fill-white" />
          </span>
          <div className="flex-1">
            <h1 className="text-[26px] font-bold leading-[1.2] text-heading">Favourites</h1>
            <p className="text-[14.5px] text-ink-muted">
              {items.length} saved item{items.length === 1 ? '' : 's'} - add them to your cart or buy now.
            </p>
          </div>
          <Link href="/" className="rounded-[12px] bg-brand-popup-bg px-[18px] py-[11px] text-[14px] font-bold text-brand hover:bg-brand hover:text-white">
            Continue shopping
          </Link>
        </div>
      ) : (
        <p className="mb-[8px] flex items-center gap-[8px] px-[4px] font-ui text-[15px] font-bold text-heading">
          <span className="flex size-[22px] items-center justify-center rounded-full bg-brand">
            <Bookmark aria-hidden="true" className="size-[12px] fill-white text-white" />
          </span>
          {items.length} saved item{items.length === 1 ? '' : 's'}
        </p>
      )}
      <ul className={d ? 'grid grid-cols-4 gap-[16px] min-[1360px]:grid-cols-5' : 'grid grid-cols-3 gap-[8px]'}>
        {items.map((item) => {
          const image = images[item.productId] || '';
          const available = item.available && !!item.productSlug && !!item.sellingPrice;
          const off = item.mrp && item.sellingPrice ? discountPercent(item.mrp, item.sellingPrice) : 0;
          const card: ProductCardData | null = available
            ? ({
                id: item.productId,
                skuId: item.skuId,
                slug: item.productSlug!,
                href: `/product/${item.productSlug}`,
                title: item.title ?? 'Product',
                image,
                sellingPrice: item.sellingPrice!,
                mrp: item.mrp ?? item.sellingPrice!,
                rating: 0,
              } as ProductCardData)
            : null;
          return (
            <li key={item.wishlistItemId} className={`flex flex-col overflow-hidden border border-card-border bg-white ${d ? 'rounded-[18px] transition-all duration-200 hover:-translate-y-[3px] hover:border-brand hover:shadow-[0_14px_28px_rgba(1,66,170,0.14)]' : 'rounded-[14px]'}`}>
              <div className="relative aspect-square bg-[#f4f7fd]">
                <Link href={item.productSlug ? `/product/${item.productSlug}` : '#'} className="absolute inset-0">
                  {image ? (
                    <Image src={image} alt="" fill sizes={d ? '260px' : '33vw'} unoptimized={skipImageOptimizer(image)} className={`object-contain ${d ? 'p-[14px]' : 'p-[6px]'} ${available ? '' : 'opacity-40 grayscale'}`} />
                  ) : (
                    <ImageOff aria-hidden="true" className="absolute inset-0 m-auto size-[24px] text-card-border" />
                  )}
                </Link>
                {off > 0 && available ? (
                  <span className={`absolute rounded-[7px] bg-[#e11d48] font-ui font-bold text-white ${d ? 'left-[10px] top-[10px] px-[8px] py-[2px] text-[12px]' : 'left-[6px] top-[6px] px-[5px] py-[1px] text-[9.5px]'}`}>{off}% OFF</span>
                ) : null}
                <button type="button" onClick={() => setConfirming(item)} aria-label="Remove from saved items" className={`absolute flex items-center justify-center rounded-full bg-white shadow ${d ? 'right-[10px] top-[10px] size-[32px] hover:text-[#e11d48]' : 'right-[5px] top-[5px] size-[22px]'}`}>
                  <X aria-hidden="true" className={d ? 'size-[16px]' : 'size-[13px]'} />
                </button>
              </div>
              <div className={`flex flex-1 flex-col gap-[3px] ${d ? 'px-[14px] pb-[10px] pt-[10px]' : 'px-[7px] pb-[6px] pt-[5px]'}`}>
                <p className={`line-clamp-2 text-black ${d ? 'min-h-[40px] text-[14.5px] font-medium leading-[20px]' : 'min-h-[32px] text-[12px] leading-[16px]'}`}>{item.title ?? 'Product'}</p>
                {available ? (
                  <p className="flex items-baseline gap-[4px]">
                    <span className={`font-ui font-bold text-heading ${d ? 'text-[18px]' : 'text-[13.5px]'}`}>{rupees(item.sellingPrice!)}</span>
                    {off > 0 && item.mrp ? <span className={`text-ink-muted line-through ${d ? 'text-[13px]' : 'text-[10.5px]'}`}>{rupees(item.mrp)}</span> : null}
                  </p>
                ) : (
                  <p className="text-[11.5px] font-semibold text-[#e11d48]">No longer available</p>
                )}
                <p className={`flex items-center gap-[3px] text-ink-muted ${d ? 'text-[12px]' : 'text-[10px]'}`}>
                  <Clock aria-hidden="true" className={d ? 'size-[12px]' : 'size-[10px]'} /> {savedWhen(item.addedAt)}
                </p>
              </div>
              {card ? (
                <div className={d ? 'grid grid-cols-2 gap-[8px] px-[14px] pb-[14px]' : 'flex flex-col gap-[4px] px-[6px] pb-[6px]'}>
                  <AddToCartButton product={card} className={`flex w-full items-center justify-center gap-[4px] bg-brand font-ui font-bold text-white ${d ? 'h-[40px] rounded-[12px] text-[14px]' : 'h-[28px] rounded-[8px] text-[12px]'}`} />
                  <button
                    type="button"
                    disabled={buying !== null}
                    onClick={() => void buyNow(item)}
                    className={`flex w-full items-center justify-center gap-[4px] bg-[#ffd60a] font-ui font-bold text-[#1f1300] disabled:opacity-60 ${d ? 'h-[40px] rounded-[12px] text-[14px]' : 'h-[28px] rounded-[8px] text-[12px]'}`}
                  >
                    {buying === item.wishlistItemId ? <Loader2 aria-hidden="true" className="size-[13px] animate-spin" /> : <ShoppingBag aria-hidden="true" className="size-[12px]" />}
                    Buy now
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirming(item)} className="mx-[6px] mb-[6px] flex h-[28px] items-center justify-center gap-[4px] rounded-[8px] border border-[#fecdd3] font-ui text-[12px] font-semibold text-[#e11d48]">
                  <Trash2 aria-hidden="true" className="size-[12px]" /> Remove
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {confirming ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 px-[24px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-[340px] rounded-[20px] bg-white p-[20px] text-center">
            <p className="font-ui text-[18px] font-bold text-heading">Remove from saved items?</p>
            <p className="mt-[6px] line-clamp-2 text-[14px] text-ink-muted">{confirming.title}</p>
            <div className="mt-[16px] flex gap-[10px]">
              <button type="button" onClick={() => setConfirming(null)} className="h-[44px] flex-1 rounded-[12px] border border-card-border font-ui font-semibold">
                Keep
              </button>
              <button
                type="button"
                onClick={() => {
                  void remove(confirming.wishlistItemId);
                  setConfirming(null);
                }}
                className="h-[44px] flex-1 rounded-[12px] bg-[#e11d48] font-ui font-bold text-white"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

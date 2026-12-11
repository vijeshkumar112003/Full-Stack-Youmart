'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProductCardData } from '@youmart/shared-client';
import { ProductCard } from '@/components/product/ProductCard';
import { MiniProductCard } from '@/components/mhome/MiniProductCard';
import { THREE_COLUMNS, useGridView } from '@/lib/grid-view';
import { GridToggle } from './GridToggle';

/**
 * Infinite-scroll product grid: server-renders the first page, then appends more via a server
 * action as a sentinel near the bottom scrolls into view (IntersectionObserver, prefetch early).
 */
export function InfiniteProductGrid({
  initial,
  total,
  loadMore,
  gridClassName,
  priorityCount = 0,
  card = 'listing',
  showToggle = true,
}: {
  initial: ProductCardData[];
  total: number;
  /** Server action: returns the products for `page` (1-based; page 1 is already in `initial`). */
  loadMore: (page: number) => Promise<ProductCardData[]>;
  gridClassName: string;
  priorityCount?: number;
  /** 'mini' = the app's compact card with Add / Buy (phone layouts); 'desk' = its desktop size;
   * 'responsive' = mini on phones and desk on desktop (search results). */
  card?: 'listing' | 'mini' | 'desk' | 'responsive';
  /** The 2×2 / 3×3 switch above the grid (off for small "similar products" grids). */
  showToggle?: boolean;
}) {
  // The shopper's 2×2 / 3×3 choice (shared by every grid and Account -> View settings).
  const three = useGridView() === 'three';
  const [products, setProducts] = useState(initial);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(initial.length >= total || initial.length === 0);
  // A new first page (a brand / filter / sort picked - same page, new server data) replaces the
  // list; without this the grid kept showing the previous brand's products.
  const [source, setSource] = useState(initial);
  if (source !== initial) {
    setSource(initial);
    setProducts(initial);
    setPage(1);
    setLoading(false);
    setDone(initial.length >= total || initial.length === 0);
  }
  const sentinel = useRef<HTMLDivElement>(null);
  // The first page the grid is showing now - a fetch started for an older one is dropped.
  const current = useRef(initial);
  useEffect(() => {
    current.current = initial;
  }, [initial]);

  const fetchNext = useCallback(async () => {
    if (loading || done) return;
    setLoading(true);
    const base = current.current;
    try {
      const next = await loadMore(page + 1);
      if (base !== current.current) return;
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const fresh = next.filter((p) => !seen.has(p.id));
        const merged = [...prev, ...fresh];
        if (fresh.length === 0 || merged.length >= total) setDone(true);
        return merged;
      });
      setPage((p) => p + 1);
    } catch {
      if (base === current.current) setDone(true);
    } finally {
      if (base === current.current) setLoading(false);
    }
  }, [loading, done, page, loadMore, total]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void fetchNext();
      },
      { rootMargin: '700px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [fetchNext, done]);

  return (
    <>
      {showToggle ? (
        <div className="mb-[8px] flex justify-end">
          <GridToggle />
        </div>
      ) : null}
      <ul className={`${gridClassName} ${three ? THREE_COLUMNS : ''}`}>
        {products.map((product, i) => (
          <li key={product.id} className={card === 'listing' ? 'mb-[10px]' : ''}>
            {card === 'mini' ? (
              <MiniProductCard product={product} />
            ) : card === 'desk' ? (
              <MiniProductCard product={product} size="desktop" />
            ) : card === 'responsive' ? (
              <>
                <div className="h-full lg:hidden">
                  <MiniProductCard product={product} />
                </div>
                {/* Desktop: the same Add + Buy card as the desktop category pages ('desk'). */}
                <div className="hidden h-full lg:block">
                  <MiniProductCard product={product} size="desktop" />
                </div>
              </>
            ) : (
              <ProductCard product={product} variant="listing" priority={i < priorityCount} />
            )}
          </li>
        ))}
      </ul>
      {!done ? (
        <div ref={sentinel} className="flex justify-center py-[26px]">
          <span
            aria-label="Loading more products"
            className="h-[28px] w-[28px] animate-spin rounded-full border-[3px] border-brand border-t-transparent"
          />
        </div>
      ) : null}
    </>
  );
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { History, PackageX, RefreshCw, Repeat2, Search, ShoppingBag } from 'lucide-react';
import { ROUTES, toCardData, type OrderListItem, type ProductCardData } from '@youmart/shared-client';
import { MiniProductCard } from '@/components/mhome/MiniProductCard';
import { api } from '@/lib/api';
import { BTN_PRIMARY, EmptyState, PageHeader, Panel, Skeleton, Tabs } from './ui';

// "Buy it again": every product from the customer's past orders (cancelled lines left out), once
// each, at today's price - the app's product cards with Add / Buy, most recently bought first.

/** How many order pages to read (newest first) - plenty for a regular shopper. */
const MAX_PAGES = 6;

type Sort = 'recent' | 'most';

interface Bought {
  productId: string;
  title: string;
  lastAt: string;
  times: number;
  units: number;
}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Products from the orders, newest purchase first. */
function boughtFrom(orders: readonly OrderListItem[]): Bought[] {
  const map = new Map<string, Bought>();
  for (const order of orders) {
    if (order.status === 'CANCELLED' || order.status === 'PENDING_PAYMENT') continue;
    const seen = new Set<string>();
    for (const line of order.lines ?? []) {
      if (line.sellerStatus === 'CANCELLED') continue;
      const b = map.get(line.productId);
      if (b) {
        if (order.createdAt > b.lastAt) b.lastAt = order.createdAt;
        if (!seen.has(line.productId)) b.times += 1;
        b.units += line.quantity;
      } else {
        map.set(line.productId, { productId: line.productId, title: line.title, lastAt: order.createdAt, times: 1, units: line.quantity });
      }
      seen.add(line.productId);
    }
  }
  return [...map.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export function BuyAgainView() {
  const [bought, setBought] = useState<Bought[] | null>(null);
  const [cards, setCards] = useState<Record<string, ProductCardData>>({});
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState<Sort>('recent');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const orders: OrderListItem[] = [];
      let cursor: string | null | undefined;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const res = await api.orders.list(cursor ? { cursor } : {});
        orders.push(...res.items);
        cursor = res.nextCursor;
        if (!cursor) break;
      }
      const list = boughtFrom(orders);
      if (!active) return;
      setBought(list);
      // Today's price, photo and SKU for each product (50 per request).
      const ids = list.map((b) => b.productId);
      const found: Record<string, ProductCardData> = {};
      for (let i = 0; i < ids.length; i += 50) {
        const { items } = await api.catalog.productCards(ids.slice(i, i + 50));
        for (const item of items) found[item.id] = toCardData(item);
      }
      if (!active) return;
      setCards(found);
      setChecked(true);
    })().catch(() => {
      if (!active) return;
      setFailed(true);
      setBought((cur) => cur ?? []);
      setChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (bought ?? []).filter((b) => cards[b.productId] && (!q || b.title.toLowerCase().includes(q)));
    return sort === 'most' ? [...list].sort((a, b) => b.times - a.times || b.units - a.units || b.lastAt.localeCompare(a.lastAt)) : list;
  }, [bought, cards, query, sort]);
  const unavailable = checked && bought ? bought.filter((b) => !cards[b.productId]).length : 0;
  const available = checked && bought ? bought.length - unavailable : 0;

  const header = (
    <PageHeader
      title="Buy it again"
      icon={RefreshCw}
      subtitle="Everything you've ordered before, at today's prices - add it to your cart in one tap."
    />
  );

  if (!checked) {
    return (
      <>
        {header}
        <div aria-busy="true" aria-label="Loading your past purchases" className="grid grid-cols-2 gap-[8px] md:grid-cols-3 lg:grid-cols-4 lg:gap-[16px] min-[1360px]:grid-cols-5">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[280px] w-full rounded-[14px] lg:h-[320px] lg:rounded-[18px]" />
          ))}
        </div>
      </>
    );
  }

  if (available === 0) {
    return (
      <>
        {header}
        <Panel>
          <EmptyState
            icon={failed ? PackageX : ShoppingBag}
            title={failed ? 'Couldn’t load your orders' : 'Nothing to buy again yet'}
            action={
              failed ? (
                <button type="button" onClick={() => window.location.reload()} className={BTN_PRIMARY}>
                  Try again
                </button>
              ) : (
                <Link href="/" className={BTN_PRIMARY}>
                  Start shopping
                </Link>
              )
            }
          >
            {failed
              ? 'Please check your connection and try again.'
              : unavailable > 0
                ? 'The products from your past orders are no longer sold on YouMart.'
                : 'Products from your orders will show up here, ready to add to your cart again.'}
          </EmptyState>
        </Panel>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="mb-[14px] flex flex-col gap-[10px] font-ui lg:mb-[18px] lg:flex-row lg:items-center lg:justify-between lg:rounded-[20px] lg:border lg:border-brand-popup-border lg:bg-white lg:px-[14px] lg:py-[12px] lg:shadow-rail-card">
        <Tabs
          label="Sort"
          value={sort}
          onChange={setSort}
          tabs={[
            { key: 'recent', label: 'Recently bought', icon: History, count: available },
            { key: 'most', label: 'Bought most', icon: Repeat2 },
          ]}
        />
        <label className="relative block lg:w-[320px]">
          <span className="sr-only">Search your past purchases</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-[14px] top-1/2 size-[17px] -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your past purchases"
            className="h-[44px] w-full rounded-[14px] border border-brand-popup-border bg-white pl-[40px] pr-[14px] text-[14.5px] text-ink-input placeholder:text-ink-placeholder focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-[20px] border border-brand-popup-border bg-white px-[16px] py-[32px] text-center font-ui text-[14.5px] text-ink-muted shadow-rail-card">
          No past purchases match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-[8px] md:grid-cols-3 lg:grid-cols-4 lg:gap-[16px] min-[1360px]:grid-cols-5">
          {shown.map((b) => (
            <li key={b.productId} className="flex flex-col">
              <p className="mb-[6px] flex items-center gap-[5px] rounded-[8px] bg-brand-popup-bg px-[9px] py-[3px] font-ui text-[11px] font-bold text-brand lg:text-[12px]">
                <RefreshCw aria-hidden="true" className="size-[11px] shrink-0" />
                <span className="truncate">
                  {b.times > 1 ? `Bought ${b.times}× · ` : 'Bought '}
                  {b.times > 1 ? 'last ' : ''}
                  {day(b.lastAt)}
                </span>
              </p>
              <div className="flex-1">
                <div className="h-full lg:hidden">
                  <MiniProductCard product={cards[b.productId]!} />
                </div>
                <div className="hidden h-full lg:block">
                  <MiniProductCard product={cards[b.productId]!} size="desktop" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {unavailable > 0 ? (
        <p className="mt-[14px] text-center font-ui text-[13px] text-ink-muted">
          {unavailable} item{unavailable === 1 ? '' : 's'} from your past orders {unavailable === 1 ? 'is' : 'are'} no longer sold.{' '}
          <Link href={ROUTES.orders} className="font-semibold text-brand hover:underline">
            See all orders
          </Link>
        </p>
      ) : null}
    </>
  );
}

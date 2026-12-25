'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw } from 'lucide-react';
import { EXPLORE_CATEGORY_PLACEHOLDER, ROUTES, taxonomyPages } from '@youmart/shared-client';
import { RailLink } from '@/components/category/RailLink';
import { TileImage } from '@/components/category/TileImage';
import type { ExploreMain, ExploreSub } from '@/lib/category-taxonomy';
import { ArrangeCategories, useCategoryOrder } from './CategoryOrder';

// Page arrows on the grid's left and right edges (vertically centred, half outside the box).
const SIDE_ARROW =
  'absolute top-1/2 z-10 flex size-[40px] -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-brand text-white shadow-carousel-arrow transition-colors hover:bg-[#013a96] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand';

/**
 * DESKTOP ONLY (>= 1025px, `lg`): "Shop by Categories" (the client's Explore Categories redesign) - 5 x 2 main-category
 * cards paged by the arrows on the grid's left and right edges (alphabetical), each with its own
 * horizontally scrolling sub-category
 * row; a sub-category opens its category page, like the app.
 */
export function ExploreCategories({ mains: natural }: { mains: readonly ExploreMain[] }) {
  // W8: the shopper's own order (saved to the account when signed in - the app uses it too).
  const { ordered: mains, save, reset, custom } = useCategoryOrder(natural);
  const [arranging, setArranging] = useState(false);
  // 5 x 2 cards per page (bigger cards; the shared default is 12).
  const pages = taxonomyPages(mains, 10);
  const [page, setPage] = useState(0);
  const items = pages[page] ?? [];
  const first = page * (pages[0]?.length ?? 0) + 1;

  const go = (next: number) => setPage(next);

  return (
    <section
      aria-labelledby="explore-categories"
      className="hidden px-[12px] pb-[6px] pt-[10px] lg:block"
    >
      <div className="mx-auto max-w-[1440px] rounded-[16px] border border-brand-popup-border bg-brand-popup-bg px-[14px] pb-[14px] pt-[14px]">
        <div className="flex items-center gap-[28px] px-[4px]">
          <h2
            id="explore-categories"
            className="flex shrink-0 items-center gap-[14px] font-ui text-[30px] font-bold leading-none text-heading"
          >
            <span aria-hidden="true" className="h-[4px] w-[34px] rounded-full bg-brand" />
            <span>
              Shop by <span className="text-brand">Categories</span>
            </span>
          </h2>
          <p className="max-w-[390px] font-sans text-[12.5px] leading-[1.5] text-ink-body">
            Everything you need, in one place. Shop from our wide range of categories and find
            exactly what you&rsquo;re looking for.
          </p>
          <div className="ml-auto flex items-center gap-[10px]">
            {custom ? (
              <button
                type="button"
                onClick={() => void reset().catch(() => {})}
                className="inline-flex h-[40px] items-center gap-[8px] rounded-[12px] border border-brand/30 bg-white px-[16px] font-ui text-[14px] font-semibold text-brand transition-colors hover:border-brand hover:bg-[#eef3fc] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <RotateCcw aria-hidden="true" className="size-[16px]" />
                Reset order
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setArranging(true)}
              className="inline-flex h-[40px] items-center gap-[8px] rounded-[12px] border border-brand/30 bg-white px-[16px] font-ui text-[14px] font-semibold text-brand transition-colors hover:border-brand hover:bg-[#eef3fc] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <LayoutGrid aria-hidden="true" className="size-[16px]" />
              {custom ? 'My order' : 'Arrange'}
            </button>
            <Link
              href={ROUTES.shop}
              className="ml-[10px] inline-flex h-[40px] items-center gap-[10px] rounded-[12px] bg-brand px-[22px] font-ui text-[14px] font-semibold text-white transition-[opacity,box-shadow] hover:opacity-90 hover:shadow-brand-button focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              View All Categories
              <ArrowRight aria-hidden="true" className="size-[16px]" strokeWidth={2.25} />
            </Link>
          </div>
        </div>

        <p aria-live="polite" className="sr-only">
          Showing categories {first} to {first + items.length - 1} of {mains.length}
        </p>
        <ArrangeCategories
          open={arranging}
          onClose={() => setArranging(false)}
          items={mains}
          onSave={async (slugs) => {
            await save(slugs);
            go(0);
          }}
        />
        <div className="relative mt-[14px]">
          <ul className="grid grid-cols-5 gap-[12px]">
            {items.map((main) => (
              <MainCard key={main.slug} main={main} />
            ))}
          </ul>
          {pages.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(page - 1)}
                disabled={page === 0}
                aria-label="Previous categories"
                className={`${SIDE_ARROW} left-[-20px]`}
              >
                <ChevronLeft aria-hidden="true" className="size-[20px]" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => go(page + 1)}
                disabled={page >= pages.length - 1}
                aria-label="Next categories"
                className={`${SIDE_ARROW} right-[-20px]`}
              >
                <ChevronRight aria-hidden="true" className="size-[20px]" strokeWidth={2.5} />
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function MainCard({ main }: { main: ExploreMain }) {
  return (
    <li className="group relative flex min-w-0 flex-col rounded-[12px] border border-cart-line bg-white p-[6px] shadow-rail-card transition-shadow hover:shadow-cart-table">
      <Link
        href={main.href}
        tabIndex={-1}
        aria-hidden="true"
        className="block overflow-hidden rounded-[9px] bg-brand-popup-bg"
      >
        {/* Lazy (no priority): the section is display:none below 1025px, so mobile never fetches these. */}
        <Image
          src={main.image.desktop ?? EXPLORE_CATEGORY_PLACEHOLDER}
          alt=""
          width={960}
          height={300}
          sizes="(min-width: 1440px) 275px, 20vw"
          className="aspect-[16/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </Link>

      <div className="flex items-center justify-between gap-[6px] px-[4px] pb-[7px] pt-[9px]">
        <h3 className="min-w-0 truncate font-ui text-[16.5px] font-semibold leading-[1.2] text-heading">
          <Link
            href={main.href}
            title={main.name}
            className="hover:text-brand focus:outline-none focus-visible:underline"
          >
            {main.name}
          </Link>
        </h3>
        <Link
          href={main.href}
          tabIndex={-1}
          aria-hidden="true"
          className="flex size-[22px] shrink-0 items-center justify-center rounded-full border border-brand text-brand transition-colors hover:bg-brand hover:text-white"
        >
          <ChevronRight className="size-[14px]" strokeWidth={3} />
        </Link>
      </div>

      <SubRow main={main} />
    </li>
  );
}

/** The card's own horizontal scroller (never scrolls the page); fades + nudges show there's more. */
function SubRow({ main }: { main: ExploreMain }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const nudge = (direction: 1 | -1) =>
    ref.current?.scrollBy({ left: direction * ref.current.clientWidth * 0.75, behavior: 'smooth' });

  return (
    <div className="relative">
      <ul
        ref={ref}
        onScroll={measure}
        aria-label={`${main.name} sub-categories`}
        className="flex snap-x snap-proximity gap-[4px] overflow-x-auto overscroll-x-contain scroll-smooth pb-[2px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {main.subcategories.map((sub) => (
          <li key={sub.slug} className="w-[62px] shrink-0 snap-start">
            <SubTile sub={sub} mainSlug={main.slug} />
          </li>
        ))}
      </ul>
      {edges.left && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[24px] bg-gradient-to-r from-white to-transparent"
          />
          <ScrollNudge
            direction={-1}
            onClick={() => nudge(-1)}
            label={`Scroll ${main.name} sub-categories left`}
          />
        </>
      )}
      {edges.right && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-[24px] bg-gradient-to-l from-white to-transparent"
          />
          <ScrollNudge
            direction={1}
            onClick={() => nudge(1)}
            label={`Scroll ${main.name} sub-categories right`}
          />
        </>
      )}
    </div>
  );
}

function ScrollNudge({
  direction,
  onClick,
  label,
}: {
  direction: 1 | -1;
  onClick: () => void;
  label: string;
}) {
  const Icon = direction === 1 ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={onClick}
      className={`absolute top-[24px] flex size-[20px] items-center justify-center rounded-full border border-card-border bg-white text-brand opacity-0 shadow-carousel-arrow transition-opacity group-hover:opacity-100 ${
        direction === 1 ? 'right-[-2px]' : 'left-[-2px]'
      }`}
    >
      <Icon aria-hidden="true" className="size-[12px]" strokeWidth={3} />
    </button>
  );
}

const TILE =
  'group/tile flex w-full flex-col items-center rounded-[7px] text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand';

function SubTile({ sub, mainSlug }: { sub: ExploreSub; mainSlug: string }) {
  return (
    <RailLink
      href={sub.href}
      mainSlug={mainSlug}
      subSlug={sub.slug}
      title={sub.name}
      className={`${TILE} hover:text-brand`}
    >
      <span className="relative block h-[82px] w-[55px] overflow-hidden rounded-[8px] border border-cart-line group-hover/tile:border-brand">
        <TileImage src={sub.image} sizes="55px" />
      </span>
      <span className="mt-[4px] line-clamp-2 block w-full hyphens-auto font-sans text-[10px] font-medium leading-[12px] text-ink-body [overflow-wrap:anywhere] group-hover/tile:text-brand">
        {sub.name}
      </span>
    </RailLink>
  );
}

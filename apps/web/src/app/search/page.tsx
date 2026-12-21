import type { Metadata } from 'next';
import Link from 'next/link';
import { PackageSearch, Search, SlidersHorizontal } from 'lucide-react';
import { CategoryBar } from '@/components/category/CategoryBar';
import { InfiniteProductGrid } from '@/components/listing/InfiniteProductGrid';
import { PhoneFilterSheet } from '@/components/search/PhoneFilterSheet';
import { SearchFilters, SearchToolbar } from '@/components/search/SearchFilters';
import { searchProductsFiltered, type SearchFilterParams } from '@/lib/catalog';
import { categoryBarMains } from '@/lib/category-taxonomy';

interface SearchPageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';

function queryOf(searchParams: SearchPageProps['searchParams']): string {
  return first(searchParams.q).slice(0, 100);
}

const SORTS = new Set(['price_asc', 'price_desc', 'newest']);
const num = (v: string) => (/^\d+(\.\d+)?$/.test(v) ? Number(v) : undefined);

/** The filters in the URL, as search-service takes them (unknown / bad values are dropped). */
function filtersOf(searchParams: SearchPageProps['searchParams']): SearchFilterParams {
  const f: SearchFilterParams = {};
  const brand = first(searchParams.brand).slice(0, 1000);
  const categories = first(searchParams.categories).slice(0, 1000);
  if (brand) f.brand = brand;
  if (categories) f.categories = categories;
  const minPrice = num(first(searchParams.minPrice));
  const maxPrice = num(first(searchParams.maxPrice));
  if (minPrice !== undefined) f.minPrice = minPrice;
  if (maxPrice !== undefined) f.maxPrice = maxPrice;
  const minRating = num(first(searchParams.minRating));
  if (minRating && minRating >= 1 && minRating <= 5) f.minRating = minRating;
  const minDiscount = num(first(searchParams.minDiscount));
  if (minDiscount && minDiscount >= 1 && minDiscount <= 99) f.minDiscount = Math.round(minDiscount);
  const sort = first(searchParams.sort);
  if (SORTS.has(sort)) f.sort = sort as SearchFilterParams['sort'];
  // "Search instead for ...": exactly what was typed, no spelling correction.
  if (first(searchParams.exact) === '1') f.exact = '1';
  for (const [key, value] of Object.entries(searchParams)) {
    if (/^f_[a-z0-9_]{1,40}$/i.test(key)) {
      const v = first(value).slice(0, 500);
      if (v) f[key as `f_${string}`] = v;
    }
  }
  return f;
}

export function generateMetadata({ searchParams }: SearchPageProps): Metadata {
  const q = queryOf(searchParams);
  return { title: q ? `Search results for “${q}” - You Mart` : 'Search - You Mart' };
}

// Header search target: a filter sidebar (price, rating, discount, brand, category, specs) and
// sorting beside the results, which infinite-scroll like the category listing.
export default async function SearchPage({ searchParams }: SearchPageProps) {
  const q = queryOf(searchParams);
  const filters = filtersOf(searchParams);
  const { products, total, filters: groups, price, correctedQuery, didYouMean } = await searchProductsFiltered(q, 1, filters);
  const filtered = Object.keys(filters).some((k) => k !== 'sort' && k !== 'exact');
  // Spelling corrected ("samsng" -> "samsung"): headings show what was searched.
  const shown = correctedQuery ?? q;

  async function loadMore(page: number) {
    'use server';
    const res = await searchProductsFiltered(q, page, filters);
    return res.products;
  }

  return (
    <>
      <CategoryBar mains={categoryBarMains()} />
      <div className="mx-auto max-w-[1440px] px-[10px] py-[20px] lg:mb-[64px] lg:mt-[28px] lg:px-[20px]">
        <div className="mb-[14px] flex items-center gap-[14px] lg:mb-[18px] lg:rounded-[24px] lg:border lg:border-brand-popup-border lg:bg-[linear-gradient(115deg,#ffffff_45%,#eaf1ff_100%)] lg:px-[24px] lg:py-[18px] lg:shadow-rail-card">
          <span className="hidden size-[52px] shrink-0 items-center justify-center rounded-[16px] bg-[linear-gradient(140deg,#0142aa,#3b82f6)] text-white shadow-[0_10px_20px_rgba(1,66,170,0.28)] lg:flex">
            <Search aria-hidden="true" className="size-[24px]" />
          </span>
          <div className="min-w-0">
            <h1 className="font-ui text-[20px] font-bold leading-[1.3] text-heading lg:text-[24px]">
              {q ? <>Results for &ldquo;{shown}&rdquo;</> : 'Search'}
            </h1>
            {correctedQuery ? (
              <p className="font-ui text-[13.5px] text-ink-body lg:text-[14.5px]">
                Showing results for <b className="font-bold italic text-brand">{correctedQuery}</b>. Search instead for{' '}
                <Link href={`/search?${new URLSearchParams({ q, exact: '1' }).toString()}`} className="font-semibold text-brand underline underline-offset-2">
                  {q}
                </Link>
              </p>
            ) : didYouMean ? (
              <p className="font-ui text-[14px] text-ink-body lg:text-[15px]">
                Did you mean{' '}
                <Link
                  href={`/search?${new URLSearchParams({ q: didYouMean }).toString()}`}
                  className="font-bold italic text-brand underline underline-offset-2"
                >
                  {didYouMean}
                </Link>
                ?
              </p>
            ) : null}
            {q && products.length > 0 ? (
              <p className="font-ui text-[13.5px] text-ink-muted lg:text-[14.5px]">
                {total.toLocaleString('en-IN')} product{total === 1 ? '' : 's'} found
              </p>
            ) : null}
          </div>
        </div>
        {q && (products.length > 0 || filtered) ? (
          <div className="lg:grid lg:grid-cols-[270px_1fr] lg:items-start lg:gap-[22px]">
            <div className="lg:sticky lg:top-[90px] lg:max-h-[calc(100vh-110px)] lg:overflow-y-auto">
              <PhoneFilterSheet activeCount={Object.keys(filters).filter((k) => k !== 'sort' && k !== 'exact').length}>
                <SearchFilters key={q} groups={groups} price={price} />
              </PhoneFilterSheet>
            </div>
            <div className="min-w-0">
              <SearchToolbar total={total} q={shown} />
              {products.length > 0 ? (
                <InfiniteProductGrid
                  key={`${q}|${JSON.stringify(filters)}`}
                  initial={products}
                  total={total}
                  loadMore={loadMore}
                  card="responsive"
                  gridClassName="grid grid-cols-2 gap-[8px] md:grid-cols-3 lg:grid-cols-4 lg:gap-[16px]"
                  priorityCount={4}
                />
              ) : (
                <div className="my-[20px] flex flex-col items-center gap-[8px] rounded-[20px] border border-brand-popup-border bg-white px-[20px] py-[40px] text-center font-ui shadow-rail-card">
                  <span className="flex size-[60px] items-center justify-center rounded-full bg-brand-popup-bg text-brand">
                    <SlidersHorizontal aria-hidden="true" className="size-[26px]" />
                  </span>
                  <p className="text-[17px] font-bold text-heading">No products match these filters</p>
                  <p className="text-[14px] text-ink-muted">Try removing a filter or two.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="my-[10px] flex flex-col items-center gap-[8px] rounded-[24px] border border-brand-popup-border bg-white px-[20px] py-[44px] text-center font-ui shadow-rail-card">
            <span className="flex size-[72px] items-center justify-center rounded-full bg-brand-popup-bg text-brand">
              <PackageSearch aria-hidden="true" className="size-[32px]" />
            </span>
            {q ? (
              <>
                <p className="mt-[4px] text-[18px] font-bold text-heading">No products found for &ldquo;{q}&rdquo;</p>
                <p className="max-w-[420px] text-[14px] text-ink-muted">
                  Check the spelling or try a shorter word. Can&rsquo;t find it? YouFind Bot can request it for you.
                </p>
                <a href="/youfind" className="mt-[8px] rounded-[14px] bg-brand px-[22px] py-[12px] text-[15px] font-bold text-white hover:bg-[#013a96]">
                  Ask YouFind Bot
                </a>
              </>
            ) : (
              <p className="mt-[4px] text-[16px] font-semibold text-heading">Type a product or brand name in the search bar above.</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

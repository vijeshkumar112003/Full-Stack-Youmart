import type { Metadata } from 'next';
import Link from 'next/link';
import { ROUTES, listingQueryString, parseListingQuery, type ListingQuery } from '@youmart/shared-client';
import { AppCategoryLayout } from '@/components/category/AppCategoryLayout';
import { CategoryBar } from '@/components/category/CategoryBar';
import { DeskCategoryHero, DeskSortBar } from '@/components/category/DeskCategory';
import { FilterSheet } from '@/components/listing/FilterSheet';
import { InfiniteProductGrid } from '@/components/listing/InfiniteProductGrid';
import { getCategoryListing, listMoreCategoryProducts } from '@/lib/catalog';
import { categoryBarMains } from '@/lib/category-taxonomy';

interface ShopPageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

/** The home rails' "View all" pages open here sorted (?orderby=date / rating ...). */
function titleOf(query: ListingQuery): string {
  switch (query.sort) {
    case 'date':
      return 'New arrivals';
    case 'rating':
      return 'Top rated';
    case 'discount':
      return 'Biggest discounts';
    case 'price':
      return 'Lowest prices';
    case 'price-desc':
      return 'Premium picks';
    default:
      return 'All products';
  }
}

export function generateMetadata({ searchParams }: ShopPageProps): Metadata {
  return { title: `${titleOf(parseListingQuery(searchParams))} - You Mart` };
}

// All products (and the home rails' "View all"): the category screen without a category - the
// app's listing on phones, and the desktop category layout (hero, sort bar, cards) on wide screens.
export default async function ShopPage({ searchParams }: ShopPageProps) {
  const query = parseListingQuery(searchParams);
  const listing = await getCategoryListing([], { ...query, page: 1 });
  const title = titleOf(query);
  const basePath = ROUTES.shop;

  async function loadMore(page: number) {
    'use server';
    const res = await listMoreCategoryProducts([], { ...query, page });
    return res.products;
  }

  const empty = (
    <div className="flex flex-col items-center gap-[10px] rounded-[20px] border border-brand-popup-border bg-white py-[48px] text-center shadow-rail-card lg:py-[56px]">
      <span className="flex size-[64px] items-center justify-center rounded-full bg-brand-popup-bg font-ui text-[28px]">📦</span>
      <p className="font-ui text-[17px] font-bold text-heading">No products match these filters</p>
      <p className="text-[14px] text-ink-muted">Try clearing the filters.</p>
      <Link href={basePath} className="mt-[6px] rounded-[12px] bg-brand px-[20px] py-[10px] font-ui text-[14px] font-bold text-white hover:bg-[#013a96]">
        Show all products
      </Link>
    </div>
  );

  return (
    <>
      <CategoryBar mains={categoryBarMains()} />
      <h1 className="sr-only">{title}</h1>
      {/* Phones / tablets: the app's listing screen. */}
      <div className="lg:hidden">
        <AppCategoryLayout
          main={null}
          title={title}
          basePath={basePath}
          query={query}
          brands={[]}
          filterButton={<FilterSheet key={`m-${listingQueryString(query)}`} variant="pill" basePath={basePath} query={query} filters={listing.filters} />}
        >
          {listing.products.length > 0 ? (
            <InfiniteProductGrid
              initial={listing.products}
              total={listing.total}
              loadMore={loadMore}
              card="mini"
              gridClassName="mb-[16px] grid grid-cols-2 gap-[8px] md:grid-cols-3"
            />
          ) : (
            empty
          )}
        </AppCategoryLayout>
      </div>
      {/* Desktop: the category layout for a wide screen. */}
      <div className="mx-auto hidden max-w-[1440px] px-[32px] pb-[32px] pt-[18px] lg:block">
        <DeskCategoryHero trail={[{ name: title, href: basePath }]} title={title} total={listing.total} brandCount={0} image={null} />
        <DeskSortBar
          basePath={basePath}
          query={query}
          filters={listing.filters}
          filterButton={<FilterSheet key={`d-${listingQueryString(query)}`} variant="desk" hideSort basePath={basePath} query={query} filters={listing.filters} />}
        />
        <div className="mt-[18px]">
          {listing.products.length > 0 ? (
            <InfiniteProductGrid
              initial={listing.products}
              total={listing.total}
              loadMore={loadMore}
              card="desk"
              gridClassName="grid grid-cols-5 gap-[16px] 2xl:grid-cols-6"
            />
          ) : (
            empty
          )}
        </div>
      </div>
    </>
  );
}

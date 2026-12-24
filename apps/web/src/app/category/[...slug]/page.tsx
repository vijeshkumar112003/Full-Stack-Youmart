import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { categoryHref, listingQueryString, parseListingQuery } from '@youmart/shared-client';
import Link from 'next/link';
import { CategoryBar } from '@/components/category/CategoryBar';
import { CategoryTaxonomySidebar } from '@/components/category/CategoryTaxonomySidebar';
import { DeskBrandWall, DeskCategoryHero, DeskSortBar } from '@/components/category/DeskCategory';
import { categoryBrands } from '@/lib/category-brands';
import { FilterSheet } from '@/components/listing/FilterSheet';
import { InfiniteProductGrid } from '@/components/listing/InfiniteProductGrid';
import { BackToTop } from '@/components/ui/BackToTop';
import { RelatedCategories } from '@/components/listing/RelatedCategories';
import { AppCategoryLayout } from '@/components/category/AppCategoryLayout';
import { getCategoryListing, listMoreCategoryProducts, resolveCategoryPath, searchProductsPage, type CategoryListing } from '@/lib/catalog';
import { categoryBarMains, categoryContext, isTaxonomyOnlyPath } from '@/lib/category-taxonomy';
import { RAIL_COOKIE, railHint } from '@/lib/category-rail';

interface CategoryPageProps {
  params: { slug: string[] };
  searchParams: Record<string, string | string[] | undefined>;
}

/** Pages under an app-menu category the catalog doesn't hold yet (e.g. Religion): its products by name. */
function searchOnlyName(path: readonly string[]): string | null {
  if (!isTaxonomyOnlyPath(path)) return null;
  const trail = categoryContext(path)?.trail;
  return trail?.[trail.length - 1]?.name ?? null;
}

export function generateMetadata({ params }: CategoryPageProps): Metadata {
  const name = resolveCategoryPath(params.slug)?.name ?? searchOnlyName(params.slug);
  return name ? { title: `Shop for ${name} | YouMart` } : {};
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const path = params.slug;
  const node = resolveCategoryPath(path);
  const searchName = node ? null : searchOnlyName(path);
  if (!node && !searchName) {
    notFound();
  }
  const nodeName = node?.name ?? searchName!;
  const query = parseListingQuery(searchParams);
  // A new random mix of this category's products on every visit (the default "relevance" sort;
  // other sorts ignore it). loadMore reuses it, so scrolling never repeats or skips a product.
  const seed = Math.floor(Math.random() * 2_000_000_000) + 1;
  const listing: CategoryListing = searchName
    ? await searchProductsPage(searchName, 1).then((r) => ({
        products: r.products,
        total: r.total,
        totalPages: Math.max(1, Math.ceil(r.total / 50)),
        filters: null,
      }))
    : await getCategoryListing(path, { ...query, page: 1 }, seed);
  const basePath = categoryHref(...path);
  // Only the brands that have products in this category (the category's brand facet).
  const brands = categoryBrands(listing.filters);
  const context = categoryContext(path);
  const title = context?.trail[context.trail.length - 1]?.name ?? nodeName;
  // The sub-category section the shopper tapped last (a page can sit under two of them).
  const hint = railHint(cookies().get(RAIL_COOKIE)?.value, context?.main ?? null);

  const here = context?.main.subcategories.flatMap((sub) => [sub, ...sub.children]).find((n) => n.match === 'catalog' && n.href === basePath);
  const heroImage = here?.image ?? context?.main.image.mobile ?? null;

  async function loadMore(page: number) {
    'use server';
    if (searchName) return (await searchProductsPage(searchName, page)).products;
    const res = await listMoreCategoryProducts(path, { ...query, page }, seed);
    return res.products;
  }

  return (
    <>
      <CategoryBar mains={categoryBarMains()} activeSlug={context?.main.slug} />
      {/* After scrolling well down the products: one tap back to the top of the category. */}
      <BackToTop />
      {/* Phones / tablets: the app's category screen. */}
      <div className="lg:hidden">
        <AppCategoryLayout
          main={context?.main ?? null}
          title={title}
          basePath={basePath}
          query={query}
          brands={brands}
          railHint={hint}
          filterButton={<FilterSheet key={`m-${listingQueryString(query)}`} variant="pill" basePath={basePath} query={query} filters={listing.filters} />}
        >
          {listing.products.length > 0 ? (
            <InfiniteProductGrid
              initial={listing.products}
              total={listing.total}
              loadMore={loadMore}
              card="mini"
              showToggle={false}
              gridClassName="mb-[16px] grid grid-cols-2 gap-[8px] md:grid-cols-3"
            />
          ) : (
            <div className="flex flex-col items-center gap-[8px] py-[48px] text-center">
              <span className="flex size-[60px] items-center justify-center rounded-full bg-brand-popup-bg font-ui text-[26px]">📦</span>
              <p className="font-ui text-[16px] font-bold text-heading">No products here yet</p>
              <p className="px-[12px] text-[13px] text-ink-muted">Try another category or clear the filters.</p>
            </div>
          )}
        </AppCategoryLayout>
      </div>
      {/* Desktop: the app's category screen laid out for a wide screen. */}
      <div className="mx-auto hidden max-w-[1440px] gap-[24px] px-[32px] pb-[8px] pt-[18px] lg:flex">
        {context && <CategoryTaxonomySidebar main={context.main} currentHref={basePath} railHint={hint} />}
        <div className="min-w-0 flex-1">
          <DeskCategoryHero
            trail={context?.trail ?? [{ name: nodeName, href: basePath }]}
            title={title}
            image={heroImage}
          />
          <DeskBrandWall brands={brands} basePath={basePath} query={query} categoryName={title} />
          <DeskSortBar
            basePath={basePath}
            query={query}
            filters={listing.filters}
            filterButton={<FilterSheet key={`d-${listingQueryString(query)}`} variant="desk" hideSort basePath={basePath} query={query} filters={listing.filters} />}
          />
          {listing.products.length > 0 ? (
            <div className="mt-[18px]">
              <InfiniteProductGrid
                initial={listing.products}
                total={listing.total}
                loadMore={loadMore}
                card="desk"
                gridClassName="grid grid-cols-4 gap-[16px] 2xl:grid-cols-5"
              />
            </div>
          ) : (
            <div className="mt-[18px] flex flex-col items-center gap-[10px] rounded-[20px] border border-brand-popup-border bg-white py-[56px] text-center shadow-rail-card">
              <span className="flex size-[72px] items-center justify-center rounded-full bg-brand-popup-bg font-ui text-[30px]">📦</span>
              <p className="font-ui text-[18px] font-bold text-heading">No products match these filters</p>
              <p className="text-[14px] text-ink-muted">Try another brand or clear the filters.</p>
              <Link href={basePath} className="mt-[6px] rounded-[12px] bg-brand px-[20px] py-[10px] font-ui text-[14px] font-bold text-white hover:bg-[#013a96]">
                Show all {title}
              </Link>
            </div>
          )}

          <RelatedCategories path={path} />
        </div>
      </div>
    </>
  );
}

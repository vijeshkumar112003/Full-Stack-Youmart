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
import { getCategoryListing, listMoreCategoryProducts, groupProductsPage, resolveCategoryPath, searchProductsPage, type CategoryListing } from '@/lib/catalog';
import { categoryBarMains, categoryContext, isTaxonomyOnlyPath, menuOnlyCategory } from '@/lib/category-taxonomy';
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
  const name = resolveCategoryPath(params.slug)?.name ?? menuOnlyCategory(params.slug)?.name ?? searchOnlyName(params.slug);
  return name ? { title: `Shop for ${name} | YouMart` } : {};
}

/** A menu category with nothing stocked yet (the app says the same). */
function ComingSoon({ name }: { name: string }) {
  return (
    <div className="mt-[10px] flex flex-col items-center gap-[8px] rounded-[16px] border border-brand-popup-border bg-white px-[12px] py-[36px] text-center">
      <span className="flex size-[60px] items-center justify-center rounded-full bg-brand-popup-bg font-ui text-[26px]">🛍️</span>
      <p className="font-ui text-[16px] font-bold text-heading">{name} coming soon</p>
      <p className="text-[13px] text-ink-muted">We&rsquo;re adding products here.</p>
      <Link
        href={`/search?q=${encodeURIComponent(name)}`}
        className="mt-[4px] rounded-[12px] bg-brand px-[18px] py-[9px] font-ui text-[13.5px] font-bold text-white hover:bg-[#013a96]"
      >
        Search all of YouMart
      </Link>
    </div>
  );
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const path = params.slug;
  const node = resolveCategoryPath(path);
  // In the app's menu but not a catalog category of its own: its items' products, or "coming soon".
  const menuOnly = node ? null : menuOnlyCategory(path);
  const searchName = node || menuOnly ? null : searchOnlyName(path);
  if (!node && !menuOnly && !searchName) {
    notFound();
  }
  const nodeName = node?.name ?? menuOnly?.name ?? searchName!;
  // Plain values: Next reads what the server action below uses up front, on every category page.
  const groupSlugs = menuOnly?.groupSlugs ?? null;
  const comingSoon = groupSlugs?.length === 0;
  const query = parseListingQuery(searchParams);
  const sortBy = query.sort;
  // A new random mix of this category's products on every visit (the default "relevance" sort;
  // other sorts ignore it). loadMore reuses it, so scrolling never repeats or skips a product.
  const seed = Math.floor(Math.random() * 2_000_000_000) + 1;
  const listing: CategoryListing = groupSlugs
    ? await groupProductsPage(groupSlugs, 1, sortBy, seed).then((r) => ({
        products: r.products,
        total: r.total,
        totalPages: Math.max(1, Math.ceil(r.total / 50)),
        filters: null,
      }))
    : searchName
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
    if (groupSlugs) return (await groupProductsPage(groupSlugs, page, sortBy, seed)).products;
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
          ) : comingSoon ? (
            <ComingSoon name={title} />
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
          ) : comingSoon ? (
            <ComingSoon name={title} />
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

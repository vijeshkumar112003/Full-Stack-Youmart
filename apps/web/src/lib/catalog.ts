// Data seam for the listing, product, search and homepage routes - the real catalog/search APIs
// through the gateway (W3). Server-side only; the pages depend on these signatures.
import {
  ApiError,
  LISTING_PAGE_SIZE,
  PRODUCT_RAIL_TITLES,
  catalogQuery,
  createApiClient,
  resolveProductRails,
  searchResultToCardData,
  toCardData,
  toProductDetailData,
  type CategoryFilters,
  type CatalogSort,
  type ListingQuery,
  type PersonalRailFeed,
  type ProductCardData,
  type ProductDetailData,
  type ProductFilter,
  type ProductListItem,
  type ProductRail,
  type ProductRailSlider,
  type SearchFilterGroup,
  type SearchQuery,
  type StoreCategory,
  type StoreSubcategory,
  accessoryCategorySlugs,
} from '@youmart/shared-client';
import { API_URL } from './api';
import { categoryTaxonomy } from './category-taxonomy';
import { storeCategories } from './categories';

// Catalog data changes with every import/price update, so Next must never cache it.
const catalogApi = createApiClient({
  baseUrl: process.env.API_INTERNAL_URL ?? API_URL,
  fetchImpl: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
});

const isNotFound = (err: unknown) => err instanceof ApiError && err.status === 404;

export interface CategoryNode {
  root: StoreCategory;
  /** Deepest matched node's display name. */
  name: string;
}

/** Resolves `/category/a/b/c` path segments against the storefront menu tree. */
export function resolveCategoryPath(segments: readonly string[]): CategoryNode | null {
  const [rootSlug, ...rest] = segments;
  const root = storeCategories.find((c) => c.slug === rootSlug);
  if (!root || rest.length > 2) {
    return null;
  }
  let name = root.name;
  let level: readonly StoreSubcategory[] = root.subcategories;
  for (const slug of rest) {
    const node = level.find((s) => s.slug === slug);
    if (!node) {
      return null;
    }
    name = node.name;
    level = node.children;
  }
  return { root, name };
}

export interface CategoryListing {
  products: ProductCardData[];
  total: number;
  totalPages: number;
  /** The category's filter definition + facets; null for /shop or a category with no catalog data yet. */
  filters: CategoryFilters | null;
}

/**
 * One generic listing for EVERY category: products and the category's data-driven filters come
 * from the API; `path` only picks the category (its last segment is the catalog slug).
 */
export async function getCategoryListing(
  path: readonly string[],
  query: ListingQuery,
  seed?: number,
): Promise<CategoryListing> {
  const category = path[path.length - 1];
  const params = catalogQuery(query, { category, seed });
  try {
    const [page, filters] = await Promise.all([
      catalogApi.catalog.listProducts(params),
      category ? catalogApi.catalog.getCategoryFilters(category, params) : Promise.resolve(null),
    ]);
    return {
      products: page.items.map(toCardData),
      total: page.total,
      totalPages: Math.max(1, Math.ceil(page.total / LISTING_PAGE_SIZE)),
      filters,
    };
  } catch (err) {
    // A storefront menu category the catalog doesn't hold yet: an empty listing, not an error.
    if (isNotFound(err)) {
      return { products: [], total: 0, totalPages: 1, filters: null };
    }
    throw err;
  }
}

export async function getProductDetail(slug: string): Promise<ProductDetailData | null> {
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  try {
    const detail = await catalogApi.catalog.getProduct(slug);
    const related = await catalogApi.catalog.listProducts({
      category: detail.category.slug,
      limit: 13,
    });
    // "Complete your choice": 12 from the same category (4 left the desktop row half empty).
    return toProductDetailData(
      detail,
      related.items
        .filter((item) => item.id !== detail.id)
        .slice(0, 12)
        .map(toCardData),
    );
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/** Products-only fetch for infinite scroll "load more" — skips the (unchanged) filter definition. */
export async function listMoreCategoryProducts(
  path: readonly string[],
  query: ListingQuery,
  seed?: number,
): Promise<{ products: ProductCardData[]; total: number }> {
  const category = path[path.length - 1];
  try {
    const page = await catalogApi.catalog.listProducts(catalogQuery(query, { category, seed }));
    return { products: page.items.map(toCardData), total: page.total };
  } catch (err) {
    if (isNotFound(err)) return { products: [], total: 0 };
    throw err;
  }
}

const GROUP_SORTS: Partial<Record<ListingQuery['sort'], SearchQuery['sort']>> = {
  price: 'price_asc',
  'price-desc': 'price_desc',
  date: 'newest',
};

/** One page of the products in ANY of these categories, mixed (a menu-only group such as
 * "Garden Netting"). */
export async function groupProductsPage(
  slugs: readonly string[],
  page: number,
  sortBy: ListingQuery['sort'],
  seed: number,
): Promise<{ products: ProductCardData[]; total: number }> {
  if (slugs.length === 0) return { products: [], total: 0 };
  const { items } = await catalogApi.catalog.listCategories();
  const ids = items.filter((c) => slugs.includes(c.slug)).map((c) => c.id);
  if (ids.length === 0) return { products: [], total: 0 };
  const sort = GROUP_SORTS[sortBy];
  const result = await catalogApi.search.products({
    categoryIn: ids.join(','),
    page,
    perPage: 50,
    seed,
    ...(sort ? { sort } : {}),
  });
  return { products: result.results.map(searchResultToCardData), total: result.found };
}

/** Search a page of products (infinite scroll). `total` is the full match count (`found`). */
export async function searchProductsPage(
  q: string,
  page: number,
  perPage = 50,
): Promise<{ products: ProductCardData[]; total: number }> {
  if (!q.trim()) return { products: [], total: 0 };
  const result = await catalogApi.search.products({ q: q.trim(), page, perPage });
  return { products: result.results.map(searchResultToCardData), total: result.found };
}

/** v1.17 search filters the results page passes on (everything but the text and paging). */
export type SearchFilterParams = Omit<SearchQuery, 'q' | 'page' | 'perPage' | 'withFilters'>;

/** Search with filters; the first page also returns the filters on offer and the price range. */
export async function searchProductsFiltered(
  q: string,
  page: number,
  filters: SearchFilterParams,
  perPage = 50,
): Promise<{
  products: ProductCardData[];
  total: number;
  filters: SearchFilterGroup[];
  price: { min: number; max: number } | null;
  /** Set when the spelling was corrected ("samsng" -> "samsung"). */
  correctedQuery?: string;
  /** A likely spelling fix that wasn't searched: "Did you mean ...?". */
  didYouMean?: string;
}> {
  if (!q.trim()) return { products: [], total: 0, filters: [], price: null };
  const result = await catalogApi.search.products({
    ...filters,
    q: q.trim(),
    page,
    perPage,
    ...(page === 1 ? { withFilters: '1' as const } : {}),
  });
  return {
    products: result.results.map(searchResultToCardData),
    total: result.found,
    filters: result.filters ?? [],
    price: result.price ?? null,
    ...(result.correctedQuery ? { correctedQuery: result.correctedQuery } : {}),
    ...(result.didYouMean ? { didYouMean: result.didYouMean } : {}),
  };
}

export async function searchProducts(q: string): Promise<ProductCardData[]> {
  if (!q.trim()) return [];
  const result = await catalogApi.search.products({ q: q.trim(), perPage: 50 });
  return result.results.map(searchResultToCardData);
}

export interface HomeProducts {
  rails: ProductRail[];
  /** Desktop (>= 1025px) rail sliders; `rails` stays the below-1025px live layout's data. */
  sliders: ProductRailSlider[];
  showcase: Record<ProductFilter, ProductCardData[]>;
}

/**
 * Homepage rails + showcase from three real catalog queries. There is no personalisation or
 * sales data yet, so "trending"/"recommended" use rating/reviews and "top deals" uses discount.
 * `personal` is the Step B seam: a per-user feed (recently viewed, recommendations) for the
 * desktop 'left-off' / 'recommended' sliders, which fall back to these catalog products.
 */
export async function getHomeProducts(personal?: PersonalRailFeed): Promise<HomeProducts> {
  // No accessories PRODUCTS on the home page (they're found in their categories and in search):
  // fetch extra, drop accessories, keep 12.
  const accessories = accessoryCategorySlugs(categoryTaxonomy);
  const fetchSorted = (sort: CatalogSort) =>
    catalogApi.catalog
      .listProducts({ sort, limit: 36 })
      .then((page) => page.items.filter((item) => !accessories.has(item.category.slug)).slice(0, 12))
      .catch(() => [] as ProductListItem[]);
  const [newestItems, topRatedItems, dealItems] = await Promise.all([
    fetchSorted('newest'),
    fetchSorted('rating'),
    fetchSorted('discount'),
  ]);
  const newest = newestItems.map(toCardData);
  const topRated = topRatedItems.map(toCardData);
  const deals = dealItems.map(toCardData);
  const popular = [...newestItems, ...topRatedItems, ...dealItems]
    .sort((a, b) => b.ratingCount - a.ratingCount || (b.rating ?? 0) - (a.rating ?? 0))
    .map(toCardData);
  const rail = (title: string, cards: ProductCardData[]): ProductRail => ({
    title,
    items: cards
      .slice(0, 4)
      .map(({ id, href, title: name, image }) => ({ id, href, title: name, image })),
  });
  // PRODUCT_RAIL_TITLES order: left-off, trending, top deals, recommended, more to explore.
  const [leftOff, trending, topDeals, recommended, explore] = PRODUCT_RAIL_TITLES;
  return {
    rails: [
      rail(leftOff, newest),
      rail(trending, topRated),
      rail(topDeals, deals),
      rail(recommended, topRated.slice(4)),
      rail(explore, newest.slice(4)),
    ].filter((r) => r.items.length > 0),
    sliders: await resolveProductRails({ newest, topRated, deals, popular }, personal),
    showcase: { new: newest, all: topRated, sale: deals },
  };
}

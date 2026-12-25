import {
  buildCategoryTaxonomy,
  categoryHref,
  type StoreCategory,
  type StoreSubcategory,
  type TaxonomyLeaf,
  type TaxonomyMain,
  type TaxonomySub,
} from '@youmart/shared-client';
import {
  CATEGORY_IMAGE_PATHS,
  CATEGORY_TAXONOMY_SOURCE,
} from '@youmart/shared-client/src/category-taxonomy.data';
import { storeCategories } from './categories';

const builtTaxonomy = buildCategoryTaxonomy(CATEGORY_TAXONOMY_SOURCE, CATEGORY_IMAGE_PATHS, storeCategories);

/**
 * App-menu mains the catalog doesn't hold yet (e.g. Religion). Like the app, they still get the
 * category screen with their sub-categories - /category/<main>[/<sub>[/<item>]] - whose products
 * come from a search by the node's name, instead of the main linking to a bare search page.
 */
export const TAXONOMY_ONLY_MAINS: ReadonlySet<string> = new Set(
  builtTaxonomy.filter((m) => m.match === 'search').map((m) => m.slug),
);

function withOwnPages(main: TaxonomyMain): TaxonomyMain {
  return {
    ...main,
    href: categoryHref(main.slug),
    match: 'catalog',
    subcategories: main.subcategories.map((sub) => ({
      ...sub,
      href: categoryHref(main.slug, sub.slug),
      match: 'catalog',
      children: sub.children.map((child) =>
        // A sub listed as its own item opens the sub's page.
        child.slug === sub.slug
          ? { ...child, href: categoryHref(main.slug, sub.slug), match: 'catalog' }
          : { ...child, href: categoryHref(main.slug, sub.slug, child.slug), match: 'catalog' },
      ),
    })),
  };
}

/** An app-menu category inside a catalog main that the catalog doesn't hold itself. */
export interface MenuOnlyCategory {
  name: string;
  /** Catalog slugs of its items that ARE in the catalog ("Garden Netting": Bird / Insect / Shade
   * ...) - the page shows their products together; empty = "coming soon". */
  groupSlugs: string[];
}
const menuOnlyPages = new Map<string, MenuOnlyCategory>();

const lastSegment = (href: string) => href.split('/').filter(Boolean).pop() ?? '';

/**
 * Menu categories without a catalog category used to link to their parent's page, so tapping
 * "Smart Watches" on the Wall Clock & Watches page did nothing. Like the app, each gets its own
 * page: /category/<main>/<sub>[/<item>].
 */
function withMenuOnlyPages(main: TaxonomyMain): TaxonomyMain {
  return {
    ...main,
    subcategories: main.subcategories.map((sub) => {
      const own = `${main.href}/${sub.slug}`;
      const children = sub.children.map((child): TaxonomyLeaf => {
        if (child.match !== 'parent') return child;
        const href = `${own}/${child.slug}`;
        menuOnlyPages.set(href, { name: child.name, groupSlugs: [] });
        return { ...child, href, match: 'catalog' };
      });
      if (sub.match !== 'parent') return { ...sub, children };
      menuOnlyPages.set(own, {
        name: sub.name,
        groupSlugs: sub.children.filter((c) => c.match === 'catalog').map((c) => lastSegment(c.href)),
      });
      return { ...sub, href: own, match: 'catalog', children };
    }),
  };
}

export const categoryTaxonomy: readonly TaxonomyMain[] = builtTaxonomy.map((m) =>
  TAXONOMY_ONLY_MAINS.has(m.slug) ? withOwnPages(m) : withMenuOnlyPages(m),
);

/** The menu-only category at a /category/... path, or null. */
export function menuOnlyCategory(path: readonly string[]): MenuOnlyCategory | null {
  return menuOnlyPages.get(categoryHref(...path)) ?? null;
}

/** What the desktop home grid needs (a sub's own items show on its category page). */
export type ExploreSub = Omit<TaxonomySub, 'children'>;
export interface ExploreMain extends Omit<TaxonomyMain, 'subcategories'> {
  subcategories: ExploreSub[];
}

export function exploreCategories(): ExploreMain[] {
  return categoryTaxonomy.map(({ subcategories, ...main }) => ({
    ...main,
    subcategories: subcategories.map(({ children: _children, ...sub }) => sub),
  }));
}

/** The desktop CategoryBar's chips; a main's subs load on demand (taxonomyMain). */
export interface CategoryBarMain {
  slug: string;
  name: string;
  href: string;
  image: string | null;
}

export function categoryBarMains(): CategoryBarMain[] {
  return categoryTaxonomy.map(({ slug, name, href, image }) => ({
    slug,
    name,
    href,
    image: image.desktop,
  }));
}

export function taxonomyMain(slug: string): TaxonomyMain | null {
  return categoryTaxonomy.find((m) => m.slug === slug) ?? null;
}

/** A catalog root the taxonomy doesn't cover, in the taxonomy's shape (placeholder artwork). */
function catalogAsTaxonomy(root: StoreCategory): TaxonomyMain {
  const node = (name: string, ...path: string[]): TaxonomyLeaf => ({
    slug: path[path.length - 1]!,
    name,
    href: categoryHref(...path),
    match: 'catalog',
    image: null,
  });
  return {
    ...node(root.name, root.slug),
    image: { desktop: null, mobile: null },
    subcategories: root.subcategories.map((sub) => ({
      ...node(sub.name, root.slug, sub.slug),
      children: sub.children.map((child) => node(child.name, root.slug, sub.slug, child.slug)),
    })),
  };
}

export interface CategoryContext {
  /** The taxonomy main whose catalog root the page is in. */
  main: TaxonomyMain;
  /** Breadcrumb from the main down to the current page, in the taxonomy's names where it has them. */
  trail: { name: string; href: string }[];
}

/** Where a /category/... page sits in the taxonomy (its sidebar + breadcrumb). */
export function categoryContext(path: readonly string[]): CategoryContext | null {
  const root = storeCategories.find((c) => c.slug === path[0]);
  if (!root) return taxonomyOnlyContext(path);
  const rootHref = categoryHref(root.slug);
  const main =
    categoryTaxonomy.find((m) => m.match === 'catalog' && m.href === rootHref) ??
    catalogAsTaxonomy(root);
  const named = [
    ...main.subcategories,
    ...main.subcategories.flatMap((sub) => sub.children),
  ].filter((n) => n.match === 'catalog');

  const trail = [{ name: main.name, href: main.href }];
  if (menuOnlyCategory(path)) {
    const sub = main.subcategories.find(
      (s) => s.href === categoryHref(...path) || s.slug === path[1],
    );
    if (sub) trail.push({ name: sub.name, href: sub.href });
    const item = path[2] ? sub?.children.find((c) => c.slug === path[2]) : undefined;
    if (item) trail.push({ name: item.name, href: item.href });
    return { main, trail };
  }
  let level: readonly StoreSubcategory[] = root.subcategories;
  for (let depth = 1; depth < path.length; depth++) {
    const node = level.find((s) => s.slug === path[depth]);
    if (!node) break;
    const href = categoryHref(...path.slice(0, depth + 1));
    trail.push({ name: named.find((n) => n.href === href)?.name ?? node.name, href });
    level = node.children;
  }
  return { main, trail };
}

/** A page under a TAXONOMY_ONLY main: /category/<main>[/<sub>[/<item>]], or null if no such node. */
function taxonomyOnlyContext(path: readonly string[]): CategoryContext | null {
  const [mainSlug, subSlug, itemSlug] = path;
  if (!mainSlug || !TAXONOMY_ONLY_MAINS.has(mainSlug) || path.length > 3) return null;
  const main = categoryTaxonomy.find((m) => m.slug === mainSlug);
  if (!main) return null;
  const trail = [{ name: main.name, href: main.href }];
  if (subSlug) {
    const sub = main.subcategories.find((s) => s.slug === subSlug);
    if (!sub) return null;
    trail.push({ name: sub.name, href: sub.href });
    if (itemSlug) {
      const item = sub.children.find((c) => c.slug === itemSlug && c.slug !== sub.slug);
      if (!item) return null;
      trail.push({ name: item.name, href: item.href });
    }
  }
  return { main, trail };
}

/** True when a /category/... path is one of those search-backed pages. */
export function isTaxonomyOnlyPath(path: readonly string[]): boolean {
  return TAXONOMY_ONLY_MAINS.has(path[0] ?? '') && !storeCategories.some((c) => c.slug === path[0]);
}

export interface RelatedCategory {
  slug: string;
  name: string;
  href: string;
  /** Portrait tile (subs/leaves) or landscape banner (mains); null = placeholder. */
  image: string | null;
}

/**
 * Best Categories Today, built from the SAME taxonomy as Explore Categories, so every tile has the
 * shared sub-category artwork. Mains (with sub-categories) rotate alphabetically from `first`; each
 * item carries its portrait image (null = placeholder).
 */
export interface BestCategoryItem {
  slug: string;
  name: string;
  href: string;
  /** Stable, globally-unique list key (`<main>/<sub>`); hrefs can repeat for non-catalog nodes. */
  key: string;
  image: string | null;
}
export interface BestCategorySlide {
  slug: string;
  name: string;
  href: string;
  items: BestCategoryItem[];
}

export function taxonomyBestSlides(first = 'fashion-jewellery'): BestCategorySlide[] {
  const slides: BestCategorySlide[] = categoryTaxonomy
    .filter((main) => main.subcategories.length > 0)
    .map((main) => ({
      slug: main.slug,
      name: main.name,
      href: main.href,
      items: main.subcategories.map((sub) => ({
        slug: sub.slug,
        name: sub.name,
        href: sub.href,
        key: `${main.slug}/${sub.slug}`,
        image: sub.image,
      })),
    }));
  const start = Math.max(
    0,
    slides.findIndex((s) => s.slug === first),
  );
  return [...slides.slice(start), ...slides.slice(0, start)];
}

/** Sibling categories of the /category/... page — the parent's other children, for "Related categories". */
export function relatedCategories(path: readonly string[]): RelatedCategory[] {
  const ctx = categoryContext(path);
  if (!ctx) return [];
  const { main } = ctx;
  const curHref = categoryHref(...path);

  if (path.length <= 1) {
    return categoryTaxonomy
      .filter((m) => m.href !== main.href)
      .map((m) => ({ slug: m.slug, name: m.name, href: m.href, image: m.image.desktop }));
  }
  if (path.length === 2) {
    return main.subcategories
      .filter((s) => s.href !== curHref)
      .map((s) => ({ slug: s.slug, name: s.name, href: s.href, image: s.image }));
  }
  const parentSub = main.subcategories.find((s) => s.children.some((c) => c.href === curHref));
  if (!parentSub) return [];
  return parentSub.children
    .filter((c) => c.href !== curHref)
    .map((c) => ({ slug: c.slug, name: c.name, href: c.href, image: c.image }));
}

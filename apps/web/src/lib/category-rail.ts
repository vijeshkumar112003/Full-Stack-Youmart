import type { TaxonomyMain, TaxonomySub } from '@youmart/shared-client';

// Which sub-category the category rail (phone) / sidebar (desktop) shows as the open section.
//
// The taxonomy (the app's menu) differs from the catalog tree: a menu item such as Kitchenware >
// Crockery > Casseroles can open a catalog page that is not under Crockery's page
// (/category/stainless-steel-vessels/casserole), and the same page can sit under two subs
// (Cookware and Crockery). So the page address alone can't say which section the shopper is in:
// the rail remembers the sub they tapped (cookie RAIL_COOKIE = "<main slug>:<sub slug>") and the
// server uses it whenever that sub really holds the current page.

export const RAIL_COOKIE = 'ym_rail';

/** "kitchenware:crockery" -> the remembered sub's slug for this main (or null). */
export function railHint(cookie: string | undefined, main: TaxonomyMain | null): string | null {
  if (!cookie || !main) return null;
  const [mainSlug, subSlug] = cookie.split(':');
  return mainSlug === main.slug && subSlug ? subSlug : null;
}

/** Does this sub hold the page at `basePath` (its own page, under it, or one of its items)? */
function holds(main: TaxonomyMain, sub: TaxonomySub, basePath: string): boolean {
  if (sub.href === main.href) return false; // a sub not in the catalog links to the main's page
  if (basePath === sub.href || basePath.startsWith(`${sub.href}/`)) return true;
  return sub.children.some((c) => c.match === 'catalog' && c.href === basePath);
}

/** The sub whose section is open for `basePath`: the remembered one when it holds the page, then
 *  the one the page sits under, then the first whose list has the page. */
export function currentSub(main: TaxonomyMain, basePath: string, hint: string | null): TaxonomySub | undefined {
  const remembered = hint ? main.subcategories.find((s) => s.slug === hint) : undefined;
  if (remembered && holds(main, remembered, basePath)) return remembered;
  return (
    main.subcategories.find((s) => s.href !== main.href && (basePath === s.href || basePath.startsWith(`${s.href}/`))) ??
    main.subcategories.find((s) => holds(main, s, basePath))
  );
}

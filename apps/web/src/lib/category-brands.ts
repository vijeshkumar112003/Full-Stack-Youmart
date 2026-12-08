import type { CategoryFilters } from '@youmart/shared-client';
import { BRAND_DOMAINS } from '@youmart/shared-client/src/brand-domains.data';
import { bundledBrandLogo } from './brand-logo-files';

/** True when the brand tile can show a logo (a bundled file, or a known official domain). */
export function hasBrandLogo(name: string): boolean {
  const key = name.trim().toLowerCase();
  return bundledBrandLogo(key) !== null || key in BRAND_DOMAINS;
}

/**
 * Only brands that have products in THIS category. Brands with a logo come first, then the
 * text-only ones; within each group, most products first. "Generic" / "Others" always last.
 */
export function categoryBrands(filters: CategoryFilters | null): { value: string; count: number }[] {
  const facet = filters?.filters.find((f) => f.key === 'brand' && f.type !== 'range');
  const values = (facet?.values ?? []).filter((v) => v.count > 0 && v.value.trim());
  const generic = (v: { value: string }) => /^(generic|unbranded|others?)$/i.test(v.value.trim());
  const noLogo = (v: { value: string }) => !hasBrandLogo(v.value);
  return [...values].sort(
    (a, b) =>
      Number(generic(a)) - Number(generic(b)) ||
      Number(noLogo(a)) - Number(noLogo(b)) ||
      b.count - a.count,
  );
}

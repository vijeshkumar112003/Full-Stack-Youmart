'use client';

import Link from 'next/link';
import type { AnchorHTMLAttributes } from 'react';
import { RAIL_COOKIE } from '@/lib/category-rail';

/** A category rail / sidebar link that remembers which sub-category section was tapped (see
 *  lib/category-rail.ts), so the next page keeps that section open. */
export function RailLink({
  href,
  mainSlug,
  subSlug,
  onClick,
  ...props
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; mainSlug: string; subSlug: string | null }) {
  return (
    <Link
      {...props}
      href={href}
      onClick={(event) => {
        document.cookie = `${RAIL_COOKIE}=${subSlug ? `${mainSlug}:${subSlug}` : ''}; path=/; max-age=3600; samesite=lax`;
        onClick?.(event);
      }}
    />
  );
}

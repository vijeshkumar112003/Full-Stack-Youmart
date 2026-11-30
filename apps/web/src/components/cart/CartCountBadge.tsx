'use client';

/**
 * Cart count on the header tile / bottom-nav tab (units, not lines; hidden at 0). Visual only -
 * the link carries `cartLinkLabel(count)` for screen readers.
 * POLISH (flagged): live's header shows no count; on white (phone bottom bar / product bar) it is the app's bright cart red (#ff1744).
 */
export function CartCountBadge({ count, tone }: { count: number; tone: 'onBrand' | 'onWhite' }) {
  if (count === 0) return null;
  return (
    <span
      aria-hidden="true"
      className={`absolute -right-[7px] -top-[7px] flex h-[18px] min-w-[18px] items-center justify-center rounded-[8px] px-[5px] font-ui text-[11px] font-bold leading-none tabular-nums ring-2 ring-white ${
        tone === 'onBrand' ? 'bg-white text-brand shadow-rail-card' : 'bg-[#ff1744] text-white'
      }`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function cartLinkLabel(count: number): string {
  return count === 0 ? 'Cart, empty' : `Cart, ${count} ${count === 1 ? 'item' : 'items'}`;
}

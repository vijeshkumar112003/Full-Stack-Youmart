// YouMart's trolley - the cart that forms the YouMart logo (public/logo.png: the blue basket that
// holds the name, the slanted back post, the handle bar at the top right, the bottom frame bar and
// two wheels), drawn as a vector so it stays crisp at any size. It is the brand's cart symbol:
// Add to Cart buttons, the header / bottom-bar cart, the cart page and the footer.
// The app's components/Trolley.tsx still has the earlier basket trolley until this one is approved.
import type { ComponentPropsWithoutRef } from 'react';

/**
 * The trolley's shapes (the owner's drawing, Dec 2026): a long base bar, the slanted post up to the
 * handle bar at the top right, and two wheels under the left part - one solid colour, no basket.
 */
export const TROLLEY_VIEWBOX = '3 5 154 80';
const FRAME = 'M8 60H101L120 10H152';
const STROKE = 8.4;
const WHEELS: readonly [number, number][] = [
  [37, 76.5],
  [69, 76.5],
];
const WHEEL_R = 7.7;
/** Small icons (buttons, tabs): bolder lines and wheels so the wide shape still reads at 16-24px. */
const ICON_STROKE = 12;
const ICON_WHEEL_R = 9.5;

/**
 * One-colour trolley (takes the text colour): use it wherever an icon goes - white on the blue
 * Add button, dark on the yellow one, grey / blue in menus. Size it with className (width; the
 * height follows the trolley's wide shape) or pass both.
 */
export function TrolleyIcon({
  className = 'size-[20px]',
  title,
  fill: _fill,
  strokeWidth: _strokeWidth,
  ...rest
}: ComponentPropsWithoutRef<'svg'> & { title?: string }) {
  // `fill` / `strokeWidth` are accepted (so it can stand in for an icon-library icon) but ignored:
  // the trolley is always drawn solid in the current text colour.
  void _fill;
  void _strokeWidth;
  return (
    <svg
      viewBox={TROLLEY_VIEWBOX}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      {...rest}
      // The trolley is wide; in a square icon box it would shrink to a thin line - let it use
      // 35% more room (layout unchanged).
      className={`${className} scale-[1.35] overflow-visible`}
      fill="currentColor"
    >
      <path d={FRAME} fill="none" stroke="currentColor" strokeWidth={ICON_STROKE} strokeLinecap="round" strokeLinejoin="round" />
      {WHEELS.map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r={ICON_WHEEL_R} />
      ))}
    </svg>
  );
}

/**
 * The cart icon with the number of items inside the trolley: the red count sits in the middle of the
 * trolley, on its base bar. `width` = the drawing's width in px (its height follows). Visual only -
 * the link around it carries `cartLinkLabel(count)`. No items: just the trolley.
 */
export function TrolleyCount({
  count,
  width = 38,
  className = '',
}: {
  count: number;
  width?: number;
  className?: string;
}) {
  const height = Math.round((width * 80) / 154);
  return (
    <span aria-hidden="true" className={`relative block shrink-0 ${className}`} style={{ width, height }}>
      <TrolleyIcon className="size-full" style={{ transform: 'none' }} />
      {count > 0 ? (
        // 34% / 40%: the middle of the space over the base bar, left of the slanted post.
        <span className="absolute bottom-[40%] left-[34%] flex h-[15px] min-w-[15px] -translate-x-1/2 items-center justify-center rounded-[8px] bg-[#ff1744] px-[3.5px] font-ui text-[10px] font-bold leading-none tabular-nums text-white ring-[1.5px] ring-white">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </span>
  );
}

/** The brand mark: the blue trolley on light backgrounds, a white one on the dark-blue footer. */
export function TrolleyMark({
  tone = 'light',
  className = 'h-[40px] w-[48px]',
  title = 'YouMart',
}: {
  /** 'light' = for white / light backgrounds, 'dark' = for the dark-blue footer. */
  tone?: 'light' | 'dark';
  className?: string;
  title?: string;
}) {
  const body = tone === 'dark' ? '#ffffff' : '#0142aa';
  return (
    <svg viewBox={TROLLEY_VIEWBOX} className={className} role="img" aria-label={title}>
      <path d={FRAME} fill="none" stroke={body} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
      {WHEELS.map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r={WHEEL_R} fill={body} />
      ))}
    </svg>
  );
}

/**
 * The brand lockup for dark backgrounds (the footers): the blue trolley on a white rounded tile -
 * like the tab icon - with the YouMart name beside it. Size the tile with `tile` (Tailwind size).
 */
export function TrolleyBadge({
  tile = 'size-[56px]',
  name = true,
  className = '',
}: {
  tile?: string;
  /** Show "YouMart" next to the tile. */
  name?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-[12px] ${className}`}>
      <span
        className={`flex shrink-0 items-center justify-center rounded-[16px] bg-white p-[10px] shadow-[0_8px_20px_rgba(0,0,0,0.25)] ${tile}`}
      >
        {/* The bold version, filling the tile (it is drawn 35% larger than its box). */}
        <TrolleyIcon className="size-full text-[#0142aa]" title="YouMart" />
      </span>
      {name ? (
        <span className="font-ui text-[22px] font-extrabold tracking-tight text-white">
          You<span className="text-[#ffd23f]">Mart</span>
        </span>
      ) : null}
    </span>
  );
}

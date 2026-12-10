// YouMart's trolley - the cart that forms the YouMart logo (public/logo.png: the blue basket that
// holds the name, the slanted back post, the handle bar at the top right, the bottom frame bar and
// two wheels), drawn as a vector so it stays crisp at any size. It is the brand's cart symbol:
// Add to Cart buttons, the header / bottom-bar cart, the cart page and the footer.
// Same drawing as the app's components/Trolley.tsx - keep the two in step.
import type { ComponentPropsWithoutRef } from 'react';

/** The trolley's shapes in a 48 x 40 box. The two slats echo the "YOU MART" lines in the logo. */
export const TROLLEY_VIEWBOX = '0 0 48 40';
const BASKET =
  'M5 5.5h31.6c1.6 0 2.7 1.5 2.3 3l-3.2 12c-.3 1.2-1.4 2-2.6 2H6.2c-1.3 0-2.4-1-2.6-2.3L2.4 8.6C2.2 7 3.4 5.5 5 5.5Z';
const SLATS = 'M9 10.7a1.3 1.3 0 0 0 0 2.6h23.4a1.3 1.3 0 0 0 0-2.6H9Zm1 5.4a1.3 1.3 0 0 0 0 2.6h20.8a1.3 1.3 0 0 0 0-2.6H10Z';
const FRAME = 'M38.2 6.4 33.6 28.6H14.5M38.6 5.6H45.8';

/**
 * One-colour trolley (takes the text colour): use it wherever an icon goes - white on the blue
 * Add button, dark on the yellow one, grey / blue in menus. Size it with className (width; the
 * height follows the 6:5 shape) or pass both.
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
      className={className}
      fill="currentColor"
    >
      <path fillRule="evenodd" d={`${BASKET}${SLATS}`} />
      <path d={FRAME} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={18.5} cy={34.6} r={3.4} />
      <circle cx={29.5} cy={34.6} r={3.4} />
    </svg>
  );
}

/**
 * The brand mark in colour: a blue trolley with yellow slats (the logo's blue and its yellow "MART")
 * on light backgrounds, or a white trolley with yellow slats on the dark-blue footer.
 */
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
      <path d={BASKET} fill={body} />
      <path d={SLATS} fill="#ffd23f" />
      <path d={FRAME} fill="none" stroke={body} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={18.5} cy={34.6} r={3.4} fill={body} />
      <circle cx={29.5} cy={34.6} r={3.4} fill={body} />
    </svg>
  );
}

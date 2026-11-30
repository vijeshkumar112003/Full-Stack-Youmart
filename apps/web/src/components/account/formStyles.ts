// Live WooCommerce form styling (login/register, order track, account forms). Sizes step down
// below 1025px exactly as live's scaled body text does.
// POLISH (W4, flagged): inputs tint their border on hover and turn brand-blue on focus; primary
// buttons get a soft brand-blue shadow on hover. Same colours, sizes and layout as live.
export const FORM_ROW = 'mb-[15px] p-[3px]';
export const FORM_LABEL =
  'mb-[6px] block font-ui text-[13.5px] font-semibold leading-[1.4] text-ink-body lg:text-[14px]';
export const FORM_INPUT =
  'h-[48px] w-full rounded-[14px] border border-brand-popup-border bg-white px-[14px] font-ui text-[15px] leading-none text-ink-input transition-[border-color,box-shadow] duration-150 placeholder:text-ink-placeholder hover:border-cart-border focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-[#f3f4f6] lg:text-[15.5px]';
export const FORM_BUTTON =
  'inline-flex h-[50px] items-center justify-center gap-[8px] rounded-[14px] bg-brand px-[28px] font-ui text-[15px] font-bold leading-none text-white shadow-[0_8px_16px_rgba(1,66,170,0.25)] transition-colors duration-150 hover:bg-[#013a96] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 disabled:shadow-none';
export const FORM_REQUIRED = 'font-bold text-woo-required';
export const FIELD_ERROR = 'mt-[4px] block font-ui text-[13px] leading-[1.4] text-woo-error';
export const FIELD_HINT = 'mt-[4px] block font-ui text-[13px] leading-[1.4] text-ink-muted';
/** Content copy + links inside account/track pages. */
export const BODY_TEXT = 'font-ui text-[16px] leading-[25.6px] text-ink-body';
export const TEXT_LINK =
  'text-brand hover:text-woo-linkHover focus:outline-none focus-visible:underline';

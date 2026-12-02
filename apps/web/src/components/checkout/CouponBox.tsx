'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Loader2, Tag, X } from 'lucide-react';
import {
  ApiError,
  formatMoney,
  type AvailableCoupon,
  type CouponQuote,
  type Money,
} from '@youmart/shared-client';
import { api } from '@/lib/api';
import { atLeast } from './PlacingOrderModal';

/**
 * Checkout coupon box (v1.13): type a code or pick one of the running offers - the ones that fit
 * this cart first with what they save; the rest say what's missing. The server validates the code
 * against the cart and the customer's past uses, and again when the order is placed.
 */
export function CouponBox({
  subtotal,
  cartItemIds,
  applied,
  onChange,
  disabled,
  compact,
}: {
  subtotal: Money;
  cartItemIds?: readonly string[];
  applied: CouponQuote | null;
  onChange: (quote: CouponQuote | null) => void;
  disabled?: boolean;
  /** Phones: the app's one-line "Apply a coupon · View all" row; the code box opens on tap. */
  compact?: boolean;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [offers, setOffers] = useState<AvailableCoupon[] | null>(null);

  useEffect(() => {
    if (!open) return;
    api.orders
      .coupons(subtotal)
      .then((r) => setOffers(r.items))
      .catch(() => setOffers([]));
  }, [open, subtotal]);

  const apply = async (value: string) => {
    const c = value.trim();
    if (!c) return;
    setBusy(c);
    setError(null);
    try {
      // A short "checking" beat so applying reads as a real check, not an instant swap.
      onChange(await atLeast(api.orders.quoteCoupon(c, cartItemIds), 900));
      setCode('');
      setOpen(false);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Could not apply the coupon.');
    } finally {
      setBusy(null);
    }
  };

  if (applied) {
    return (
      <div
        className={`flex items-center gap-[10px] font-ui ring-1 ring-[#86d3a3] ${
          compact
            ? 'rounded-[12px] bg-[#e8f8ee] px-[10px] py-[7px]'
            : 'mb-[16px] rounded-[16px] bg-[#e8f8ee] px-[14px] py-[11px]'
        }`}
      >
        <Tag
          aria-hidden="true"
          className={`${compact ? 'size-[16px]' : 'size-[18px]'} text-woo-success`}
        />
        <div className="min-w-0 flex-1">
          <p
            className={`${compact ? 'text-[14px] leading-[19px]' : 'text-[14.5px]'} font-semibold text-heading`}
          >
            {applied.coupon.code} applied
          </p>
          <p className={`${compact ? 'text-[12px]' : 'text-[13px]'} text-woo-success`}>
            You save {formatMoney(applied.discount)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled}
          aria-label="Remove coupon"
          className="flex size-[30px] items-center justify-center rounded-full text-ink-muted hover:bg-white hover:text-woo-error"
        >
          <X aria-hidden="true" className="size-[16px]" />
        </button>
      </div>
    );
  }

  if (compact && !expanded) {
    return (
      <button
        type="button"
        onClick={() => {
          setExpanded(true);
          setOpen(true);
        }}
        disabled={disabled}
        className="flex w-full items-center gap-[10px] rounded-[12px] border border-dashed border-brand px-[10px] py-[8px] text-left font-ui"
      >
        <Tag aria-hidden="true" className="size-[17px] text-brand" />
        <span className="flex-1 text-[14px] font-semibold text-heading">Apply a coupon</span>
        <span className="text-[12.5px] font-bold text-brand">View all</span>
        <ChevronDown aria-hidden="true" className="size-[15px] -rotate-90 text-brand" />
      </button>
    );
  }

  return (
    <div
      className={`${compact ? 'rounded-[12px] p-[10px]' : 'mb-[16px] rounded-[16px] p-[12px]'} bg-[#f8faff] font-ui ring-1 ring-brand-popup-border`}
    >
      <label
        htmlFor="coupon-code"
        className={`mb-[6px] block ${compact ? 'text-[13.5px]' : 'text-[14px]'} font-semibold text-heading`}
      >
        Have a coupon?
      </label>
      <div className="flex gap-[8px]">
        <input
          id="coupon-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void apply(code);
            }
          }}
          placeholder="Enter coupon code"
          disabled={disabled}
          className={`${compact ? 'h-[38px] text-[13.5px]' : 'h-[44px] text-[14px]'} min-w-0 flex-1 rounded-[12px] border border-brand-popup-border bg-white px-[12px] uppercase tracking-[0.06em] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20`}
        />
        <button
          type="button"
          onClick={() => void apply(code)}
          disabled={disabled || !code.trim() || busy !== null}
          className={`${compact ? 'h-[38px] px-[14px] text-[13.5px]' : 'h-[44px] px-[18px] text-[14px]'} rounded-[12px] bg-brand font-bold text-white hover:bg-[#013a96] disabled:opacity-50`}
        >
          {busy === code.trim() && code.trim() ? (
            <Loader2 aria-hidden="true" className="size-[16px] animate-spin" />
          ) : (
            'Apply'
          )}
        </button>
      </div>
      {error && <p className="mt-[6px] text-[13px] text-woo-error">{error}</p>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mt-[8px] flex items-center gap-[4px] text-[13.5px] font-semibold text-brand"
      >
        View available offers
        <ChevronDown
          aria-hidden="true"
          className={`size-[15px] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <ul className="mt-[8px] flex flex-col gap-[8px]">
          {!offers ? (
            <li className="text-[13px] text-ink-muted">Loading offers&hellip;</li>
          ) : offers.length === 0 ? (
            <li className="text-[13px] text-ink-muted">No offers right now.</li>
          ) : (
            offers.map((o) => (
              <li
                key={o.code}
                className={`rounded-[8px] border border-dashed p-[10px] ${
                  o.applicable ? 'border-brand' : 'border-brand-popup-border opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-[8px]">
                  <span className="rounded-[8px] border border-dashed border-brand bg-brand-popup-bg px-[8px] py-[2px] text-[12.5px] font-bold tracking-[0.06em] text-brand">
                    {o.code}
                  </span>
                  {o.applicable && (
                    <button
                      type="button"
                      onClick={() => void apply(o.code)}
                      disabled={disabled || busy !== null}
                      className="text-[13px] font-bold text-brand hover:underline"
                    >
                      {busy === o.code ? 'Applying…' : 'APPLY'}
                    </button>
                  )}
                </div>
                <p className="mt-[4px] text-[14px] font-semibold text-heading">{o.title}</p>
                {o.applicable ? (
                  <p className="text-[12.5px] font-semibold text-woo-success">
                    You save {formatMoney(o.discount)}
                  </p>
                ) : (
                  o.reason && <p className="text-[12.5px] text-[#c47f00]">{o.reason}</p>
                )}
                {o.description && <p className="text-[12.5px] text-ink-muted">{o.description}</p>}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

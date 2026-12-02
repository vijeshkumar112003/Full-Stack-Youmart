'use client';

import { Banknote, CreditCard, ShieldCheck } from 'lucide-react';
import {
  COD_MAX_AMOUNT,
  PAYMENT_METHODS,
  formatMoney,
  type PaymentMethodId,
} from '@youmart/shared-client';

interface PaymentMethodsProps {
  selected: PaymentMethodId;
  onSelect: (id: PaymentMethodId) => void;
  disabled?: boolean;
  /** Cash on Delivery offered for this order (total within the COD limit). */
  codAllowed?: boolean;
  /** Phones: the app's compact rows (title + one line, icon on the right, no description box). */
  compact?: boolean;
}

/** The app's checkout payment rows (apps/mobile/src/app/checkout.tsx "method"). */
function CompactMethods({
  selected,
  onSelect,
  disabled,
  codAllowed = true,
}: Omit<PaymentMethodsProps, 'compact'>) {
  return (
    <fieldset className="flex flex-col gap-[8px] font-ui" disabled={disabled}>
      <legend className="sr-only">Payment method</legend>
      {PAYMENT_METHODS.map((method) => {
        const checked = method.id === selected;
        const cod = method.id === 'cod';
        const unavailable = cod && !codAllowed;
        return (
          <label
            key={method.id}
            className={`flex items-center gap-[10px] rounded-[12px] border px-[10px] py-[8px] ${
              checked ? 'border-brand bg-brand-popup-bg' : 'border-brand-popup-border bg-white'
            } ${unavailable ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'}`}
          >
            <input
              type="radio"
              name="payment-method"
              value={method.id}
              checked={checked}
              onChange={() => onSelect(method.id)}
              disabled={unavailable}
              className="size-[18px] shrink-0 accent-brand"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold leading-[19px] text-heading">
                {cod ? 'Cash on Delivery' : 'Pay online'}
              </span>
              <span className="block text-[12px] leading-[16px] text-ink-body">
                {cod
                  ? unavailable
                    ? `Available for orders up to ${formatMoney(COD_MAX_AMOUNT)}`
                    : 'Pay in cash or UPI when your order arrives'
                  : 'UPI, GPay, PhonePe, cards, net banking'}
              </span>
            </span>
            <span
              className={`flex size-[30px] shrink-0 items-center justify-center rounded-[10px] ${cod ? 'bg-[#e8f7ee]' : 'bg-brand-popup-bg'}`}
            >
              {cod ? (
                <Banknote
                  aria-hidden="true"
                  className={`size-[17px] ${unavailable ? 'text-ink-muted' : 'text-woo-success'}`}
                />
              ) : (
                <CreditCard aria-hidden="true" className="size-[17px] text-brand" />
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

// Live #payment list: 28px indent, 16/22 semibold labels, and the selected method's grey box
// (#efefef, 1px #01589e, radius 10) with an arrow pointing up at its label.
export function PaymentMethods({
  selected,
  onSelect,
  disabled,
  codAllowed = true,
  compact,
}: PaymentMethodsProps) {
  if (compact) {
    return (
      <CompactMethods
        selected={selected}
        onSelect={onSelect}
        disabled={disabled}
        codAllowed={codAllowed}
      />
    );
  }
  return (
    <fieldset className="mb-[16px] mt-[24px]" disabled={disabled}>
      <legend className="sr-only">Payment method</legend>
      <ul>
        {PAYMENT_METHODS.map((method) => {
          const checked = method.id === selected;
          const cod = method.id === 'cod';
          const unavailable = cod && !codAllowed;
          return (
            <li
              key={method.id}
              className={`relative mb-[12px] rounded-[16px] border py-[14px] pl-[46px] pr-[14px] font-sans leading-[32px] transition-colors ${
                checked
                  ? 'border-brand bg-[#f3f7fe] ring-1 ring-brand'
                  : 'border-brand-popup-border bg-white hover:border-brand/50'
              }`}
            >
              <input
                id={`payment-${method.id}`}
                type="radio"
                name="payment-method"
                value={method.id}
                checked={checked}
                onChange={() => onSelect(method.id)}
                disabled={unavailable}
                aria-describedby={`payment-${method.id}-box`}
                className="absolute left-[16px] top-[16px] size-[20px] accent-brand"
              />
              <label
                htmlFor={`payment-${method.id}`}
                className={`block text-[14.6px] font-semibold leading-[22px] text-ink-body lg:text-[16px] ${
                  unavailable ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
                }`}
              >
                {method.label}
                <span className="mt-[6px] flex items-center gap-[8px] font-ui text-[12px] font-medium leading-none text-cart-ink">
                  {cod ? (
                    <>
                      <Banknote aria-hidden="true" className="size-[18px] text-woo-success" />
                      {unavailable
                        ? `Available for orders up to ${formatMoney(COD_MAX_AMOUNT)}`
                        : 'Pay when it arrives'}
                    </>
                  ) : (
                    <>
                      <CreditCard aria-hidden="true" className="size-[18px] text-brand" />
                      Pay by Razorpay
                    </>
                  )}
                </span>
              </label>
              {checked && (
                <div
                  id={`payment-${method.id}-box`}
                  className="mt-[10px] rounded-[12px] bg-white p-[12px] text-[13.4px] leading-[1.5] text-ink-body ring-1 ring-brand-popup-border lg:text-[14px]"
                >
                  {method.description}
                  {/* POLISH (W5, flagged): reassurance line under the Razorpay description. */}
                  {!cod && (
                    <span className="mt-[8px] flex items-center gap-[6px] font-ui text-[12.5px] font-medium text-cart-ink">
                      <ShieldCheck aria-hidden="true" className="size-[15px] text-woo-success" />
                      100% secure payments. YouMart never sees your card or UPI details.
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

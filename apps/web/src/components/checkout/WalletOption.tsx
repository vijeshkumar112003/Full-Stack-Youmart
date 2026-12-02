'use client';

import Link from 'next/link';
import { Wallet } from 'lucide-react';
import {
  ROUTES,
  formatMoney,
  walletSplit,
  type Money,
  type WalletSummary,
} from '@youmart/shared-client';

interface WalletOptionProps {
  wallet: WalletSummary;
  total: Money;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
  /** Cash on Delivery is chosen: the wallet can't be combined with it. */
  cod?: boolean;
  /** Phones: the app's smaller wallet row. */
  compact?: boolean;
}

/** W9 on the website: "Use YouMart Wallet" at checkout - wallet first, Razorpay for any rest. */
export function WalletOption({
  wallet,
  total,
  on,
  onChange,
  disabled,
  cod,
  compact,
}: WalletOptionProps) {
  const has = wallet.available !== '0.00';
  const split = walletSplit(total, wallet.available);
  const active = on && has && !cod;
  return (
    <div
      className={`${compact ? 'mt-[8px] p-[10px]' : 'mt-[20px] p-[14px]'} rounded-[12px] border font-ui transition-colors ${
        active ? 'border-brand bg-[#f3f7fe]' : 'border-catalog-rule bg-white'
      }`}
    >
      <label
        className={`flex ${compact ? 'items-center gap-[10px]' : 'items-start gap-[12px]'} ${has && !cod ? 'cursor-pointer' : 'cursor-not-allowed'}`}
      >
        <span
          className={`flex ${compact ? 'size-[32px]' : 'size-[38px]'} shrink-0 items-center justify-center rounded-[10px] bg-brand text-white`}
        >
          <Wallet aria-hidden="true" className={compact ? 'size-[16px]' : 'size-[18px]'} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block ${compact ? 'text-[14px] leading-[19px]' : 'text-[15px]'} font-semibold text-heading`}
          >
            {compact ? 'Use YouMart Wallet' : 'YouMart Wallet'}
          </span>
          <span
            className={`block ${compact ? 'text-[12px] leading-[16px]' : 'text-[13px]'} text-ink-muted`}
          >
            {has ? (
              <>
                Available <strong className="text-heading">{formatMoney(wallet.available)}</strong>
              </>
            ) : (
              <>
                No balance yet ·{' '}
                <Link
                  href={`${ROUTES.wallet}?add=1`}
                  className="font-semibold text-brand hover:underline"
                >
                  Add money
                </Link>
              </>
            )}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Use YouMart Wallet"
          checked={active}
          disabled={disabled || !has || cod}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`relative ${compact ? '' : 'mt-[8px]'} h-[22px] w-[40px] shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${
            active ? 'bg-brand' : 'bg-[#cbd5e1]'
          } ${!has || cod ? 'opacity-50' : ''}`}
        >
          <span
            className={`absolute top-[3px] size-[16px] rounded-full bg-white shadow transition-[left] ${active ? 'left-[21px]' : 'left-[3px]'}`}
          />
        </span>
      </label>
      {cod && has ? (
        <p
          className={`${compact ? 'mt-[6px] text-[11.5px]' : 'mt-[10px] text-[12.5px]'} text-ink-muted`}
        >
          The wallet can&rsquo;t be combined with Cash on Delivery - choose online payment to use
          it.
        </p>
      ) : active ? (
        <div
          className={`${compact ? 'mt-[8px] pt-[6px] text-[13px]' : 'mt-[12px] pt-[10px] text-[13.5px]'} space-y-[4px] border-t border-[#d6e2f7]`}
        >
          <p className="flex justify-between">
            <span className="text-ink-muted">From wallet</span>
            <strong className="tabular-nums text-[#15803d]">−{formatMoney(split.wallet)}</strong>
          </p>
          <p className="flex justify-between">
            <span className="text-ink-muted">
              {split.online === '0.00' ? 'Left to pay' : 'Pay by Razorpay'}
            </span>
            <strong className="tabular-nums text-heading">{formatMoney(split.online)}</strong>
          </p>
          {split.online === '0.00' ? (
            <p className="pt-[2px] text-[12.5px] font-semibold text-[#15803d]">
              Your wallet covers this whole order.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

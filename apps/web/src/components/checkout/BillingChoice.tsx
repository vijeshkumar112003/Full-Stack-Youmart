'use client';

import { Check, Receipt } from 'lucide-react';
import { ADDRESS_TYPES, addressLines, type Address } from '@youmart/shared-client';

// Billing address at checkout, as in the app (apps/mobile/src/app/checkout.tsx): ticked = bill to
// the delivery address; unticked = pick another saved address for the invoice. order-service gets
// `billingAddressId` only when it differs from the delivery address.
export function BillingChoice({
  addresses,
  deliveryId,
  same,
  billingId,
  onSame,
  onBilling,
}: {
  addresses: readonly Address[];
  deliveryId: string | null;
  same: boolean;
  billingId: string | null;
  onSame: (same: boolean) => void;
  onBilling: (id: string) => void;
}) {
  if (!deliveryId || addresses.length === 0) return null;
  const typeOf = (a: Address) => ADDRESS_TYPES.find((t) => t.value === a.addressType)?.label ?? a.addressType;

  return (
    <div className="mt-[10px] border-t border-brand-popup-border pt-[10px] font-ui">
      <label className="flex cursor-pointer items-center gap-[10px] text-[14px] font-semibold text-heading">
        <input
          type="checkbox"
          checked={same}
          onChange={(e) => {
            const next = e.target.checked;
            onSame(next);
            // Unticked: start from another saved address (the delivery one if it's the only).
            if (!next && !billingId) onBilling(addresses.find((a) => a.id !== deliveryId)?.id ?? deliveryId);
          }}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`flex size-[20px] shrink-0 items-center justify-center rounded-[6px] border-[1.5px] peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${
            same ? 'border-brand bg-brand text-white' : 'border-[#94a3b8] bg-white'
          }`}
        >
          {same ? <Check className="size-[14px]" strokeWidth={3} /> : null}
        </span>
        Billing address same as delivery
      </label>

      {!same ? (
        <fieldset className="mt-[10px] rounded-[12px] bg-[#f8faff] p-[8px] lg:p-[10px]">
          <legend className="sr-only">Choose a billing address</legend>
          <p className="mb-[6px] flex items-center gap-[6px] px-[2px] text-[11.5px] font-bold uppercase tracking-[0.06em] text-brand">
            <Receipt aria-hidden="true" className="size-[14px]" /> Bill to
          </p>
          <ul className="grid gap-[6px] lg:grid-cols-2">
            {addresses.map((a) => {
              const on = a.id === billingId;
              const [, ...rest] = addressLines(a).filter((l) => !l.startsWith('Phone:'));
              return (
                <li key={a.id}>
                  <label
                    className={`flex h-full cursor-pointer items-start gap-[10px] rounded-[12px] border px-[10px] py-[8px] ${
                      on ? 'border-brand bg-white' : 'border-brand-popup-border bg-white/70'
                    }`}
                  >
                    <input
                      type="radio"
                      name="billing-address"
                      value={a.id}
                      checked={on}
                      onChange={() => onBilling(a.id)}
                      className="mt-[3px] size-[16px] shrink-0 accent-brand"
                    />
                    <span className="min-w-0 text-[13px] leading-[1.45] text-ink-body">
                      <span className="block font-bold text-heading">
                        {a.fullName}{' '}
                        <span className="ml-[4px] rounded-[6px] bg-brand-popup-bg px-[6px] py-[1px] text-[11px] font-bold text-brand">
                          {typeOf(a)}
                        </span>
                        {a.id === deliveryId ? <span className="ml-[6px] text-[11.5px] font-semibold text-ink-muted">(delivery)</span> : null}
                      </span>
                      <span className="line-clamp-2">{rest.join(', ')}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {addresses.length === 1 ? (
            <p className="mt-[6px] px-[2px] text-[12.5px] text-ink-muted">
              To bill somewhere else, add another address with &ldquo;Add a new address&rdquo; above.
            </p>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  );
}

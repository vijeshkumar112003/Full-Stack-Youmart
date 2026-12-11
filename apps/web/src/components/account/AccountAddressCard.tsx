'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MapPin, Plus, Settings2 } from 'lucide-react';
import { ROUTES, type Address } from '@youmart/shared-client';
import { setDeliveryChoice, useAddresses, useDeliveryChoice } from '@/lib/addresses';
import { useSession } from '@/lib/session';

/**
 * "Delivery address" on the account page: the address orders go to now, with Change (pick
 * another saved address right here) and Manage (the address book: add, edit, delete). Reads the
 * shared list + pick (lib/addresses), so the header's "Deliver to" updates at once.
 */
export function AccountAddressCard({ className = '' }: { className?: string }) {
  const session = useSession();
  const { addresses } = useAddresses();
  const choice = useDeliveryChoice();
  const [changing, setChanging] = useState(false);
  if (session.status !== 'authenticated' || addresses === null) return null;

  const selected: Address | undefined =
    addresses.find((a) => a.id === choice) ??
    addresses.find((a) => a.isDefault) ??
    addresses[0];
  const line = (a: Address) => [a.line1, a.line2, `${a.city} - ${a.pincode}`].filter(Boolean).join(', ');

  return (
    <section aria-label="Delivery address" className={`rounded-[18px] border border-brand-popup-border bg-white p-[14px] ${className}`}>
      <div className="flex items-center gap-[10px]">
        <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[12px] bg-[#e6f7f5]">
          <MapPin aria-hidden="true" className="size-[18px] text-[#0f766e]" />
        </span>
        <p className="min-w-0 flex-1 font-ui text-[15px] font-bold text-heading">Delivery address</p>
        <Link
          href={ROUTES.addresses}
          className="flex shrink-0 items-center gap-[4px] rounded-[10px] border border-brand-popup-border bg-brand-popup-bg px-[10px] py-[5px] font-ui text-[12.5px] font-bold text-brand hover:bg-brand hover:text-white"
        >
          <Settings2 aria-hidden="true" className="size-[13px]" /> Manage
        </Link>
      </div>

      {selected ? (
        <div className="mt-[10px] flex items-start gap-[10px] rounded-[12px] bg-[#f6f9fe] px-[12px] py-[10px]">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-ui text-[14px] font-semibold text-heading">{selected.fullName}</span>
            <span className="mt-[1px] line-clamp-2 block text-[12.5px] leading-[17px] text-ink-muted">{line(selected)}</span>
          </span>
          {addresses.length > 1 ? (
            <button
              type="button"
              aria-expanded={changing}
              onClick={() => setChanging((v) => !v)}
              className="shrink-0 rounded-[10px] bg-brand px-[12px] py-[5px] font-ui text-[12.5px] font-bold text-white"
            >
              {changing ? 'Done' : 'Change'}
            </button>
          ) : null}
        </div>
      ) : (
        <Link
          href={ROUTES.addresses}
          className="mt-[10px] flex items-center justify-center gap-[6px] rounded-[12px] border border-dashed border-brand py-[10px] font-ui text-[13.5px] font-semibold text-brand"
        >
          <Plus aria-hidden="true" className="size-[15px]" /> Add a delivery address
        </Link>
      )}

      {changing && selected ? (
        <div role="radiogroup" aria-label="Choose a delivery address" className="mt-[8px] flex flex-col gap-[6px]">
          {addresses.map((a) => {
            const on = a.id === selected.id;
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setDeliveryChoice(a.id);
                  setChanging(false);
                }}
                className={`flex items-start gap-[10px] rounded-[12px] border px-[12px] py-[9px] text-left ${on ? 'border-brand bg-[#f3f7fe]' : 'border-card-border bg-white'}`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-[1px] flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-[#c3cfe2]'}`}
                >
                  {on ? <span className="size-[8px] rounded-full bg-brand" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-ui text-[13.5px] font-semibold text-heading">{a.fullName}</span>
                  <span className="line-clamp-1 block text-[12px] text-ink-muted">{line(a)}</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

'use client';

import { useState } from 'react';
import { ChevronDown, MapPin, Plus } from 'lucide-react';
import {
  ADDRESS_TYPES,
  EMPTY_ADDRESS_FORM,
  addressLines,
  type Address,
  type AddressInput,
} from '@youmart/shared-client';
import { AddressForm } from '@/components/account/AddressForm';
import { api } from '@/lib/api';
import { setDeliveryChoice } from '@/lib/addresses';

interface AddressPickerProps {
  addresses: readonly Address[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Called with the saved address once address-service has stored it. */
  onAdded: (address: Address) => Promise<void>;
}

// Saved-address cards (address-service model) instead of live's one-off billing form; a new
// address is saved to the address book, and checkout only sends its id.
export function AddressPicker({ addresses, selectedId, onSelect, onAdded }: AddressPickerProps) {
  const [adding, setAdding] = useState(addresses.length === 0);
  // Phones: only the chosen address until "Change" opens the list (less scrolling).
  const [showAll, setShowAll] = useState(false);

  const save = async (input: AddressInput) => {
    const address = await api.addresses.create({
      ...input,
      isDefault: addresses.length === 0 || Boolean(input.isDefault),
    });
    setDeliveryChoice(address.id); // the header's "Deliver to" shows it straight away
    await onAdded(address);
    setAdding(false);
  };

  if (adding) {
    return (
      <div className="rounded-[20px] bg-[#f3f7fe] p-[10px] lg:p-[14px]">
        <AddressForm
          title="Add a new address"
          initial={{ ...EMPTY_ADDRESS_FORM, isDefault: addresses.length === 0 }}
          onSave={save}
          onCancel={() => setAdding(false)}
        />
      </div>
    );
  }

  const typeOf = (address: Address) =>
    ADDRESS_TYPES.find((t) => t.value === address.addressType)?.label ?? address.addressType;
  const chosen = addresses.find((a) => a.id === selectedId) ?? addresses[0];
  const phoneList = showAll || !chosen ? addresses : [chosen];

  return (
    <>
      {/* Phones: compact cards - name + type on one line, the address in two. */}
      <fieldset className="lg:hidden">
        <legend className="sr-only">Choose a delivery address</legend>
        <ul className="grid gap-[8px]">
          {phoneList.map((address) => {
            const selected = address.id === selectedId;
            return (
              <li key={address.id}>
                <label
                  className={`flex w-full cursor-pointer items-start gap-[10px] rounded-[12px] border px-[10px] py-[8px] font-ui ${
                    selected ? 'border-brand bg-[#f3f7fe]' : 'border-brand-popup-border bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="delivery-address-phone"
                    value={address.id}
                    checked={selected}
                    onChange={() => {
                      onSelect(address.id);
                      setShowAll(false);
                    }}
                    className="mt-[2px] size-[17px] shrink-0 accent-brand"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-[6px]">
                      <strong className="truncate text-[14px] text-heading">
                        {address.fullName}
                      </strong>
                      <span className="shrink-0 rounded-[6px] bg-brand-popup-bg px-[6px] text-[10.5px] font-semibold uppercase text-brand">
                        {typeOf(address)}
                      </span>
                      {address.isDefault ? (
                        <span className="shrink-0 text-[10.5px] font-semibold uppercase text-ink-muted">
                          Default
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-[1px] line-clamp-2 text-[12.5px] leading-[1.4] text-ink-body">
                      {addressLines(address).slice(1).join(', ')}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="mt-[8px] flex gap-[8px]">
          {addresses.length > 1 ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="flex h-[34px] flex-1 items-center justify-center gap-[4px] rounded-[10px] bg-brand-popup-bg font-ui text-[13px] font-bold text-brand"
            >
              <MapPin aria-hidden="true" className="size-[15px]" />
              {showAll ? 'Show less' : `Change (${addresses.length - 1} more)`}
              <ChevronDown
                aria-hidden="true"
                className={`size-[14px] transition-transform ${showAll ? 'rotate-180' : ''}`}
              />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex h-[34px] flex-1 items-center justify-center gap-[4px] rounded-[10px] border border-dashed border-brand-popup-border font-ui text-[13px] font-bold text-brand"
          >
            <Plus aria-hidden="true" className="size-[15px]" strokeWidth={2.5} /> Add new
          </button>
        </div>
      </fieldset>

      <fieldset className="hidden lg:block">
        <legend className="sr-only">Choose a delivery address</legend>
        <ul className="grid gap-[12px] lg:grid-cols-2">
          {addresses.map((address) => {
            const selected = address.id === selectedId;
            const type =
              ADDRESS_TYPES.find((t) => t.value === address.addressType)?.label ??
              address.addressType;
            return (
              <li key={address.id} className="flex">
                <label
                  className={`flex w-full cursor-pointer gap-[12px] rounded-[16px] border p-[14px] transition-colors ${
                    selected
                      ? 'border-brand bg-[#f3f7fe] ring-1 ring-brand'
                      : 'border-brand-popup-border bg-white hover:border-brand/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="delivery-address"
                    value={address.id}
                    checked={selected}
                    onChange={() => onSelect(address.id)}
                    className="mt-[3px] size-[18px] shrink-0 accent-brand"
                  />
                  <span className="min-w-0 font-ui text-[14.6px] leading-[1.55] text-ink-body lg:text-[15px]">
                    <span className="mb-[2px] flex flex-wrap items-center gap-[8px]">
                      <strong className="text-heading">{address.fullName}</strong>
                      <span className="rounded-[6px] bg-brand-popup-bg px-[7px] text-[11px] font-semibold uppercase tracking-[0.04em] text-brand">
                        {type}
                      </span>
                      {address.isDefault && (
                        <span className="rounded-[10px] bg-brand px-[8px] text-[11px] font-semibold uppercase tracking-[0.04em] text-white">
                          Default
                        </span>
                      )}
                    </span>
                    {addressLines(address)
                      .slice(1)
                      .map((line) => (
                        <span key={line} className="block">
                          {line}
                        </span>
                      ))}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-[12px] flex w-full items-center justify-center gap-[6px] rounded-[16px] border-2 border-dashed border-brand-popup-border py-[12px] font-ui text-[14.5px] font-bold text-brand transition-colors hover:border-brand hover:bg-brand-popup-bg"
        >
          <Plus aria-hidden="true" className="size-[16px]" strokeWidth={2.5} />
          Add a new address
        </button>
      </fieldset>
    </>
  );
}

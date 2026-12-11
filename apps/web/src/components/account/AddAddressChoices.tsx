'use client';

import Link from 'next/link';
import { ChevronRight, LocateFixed, Map, PencilLine } from 'lucide-react';
import { ROUTES } from '@youmart/shared-client';

// The app's three ways to add an address (AddAddressOptions), as the same tiles on the website.
export type AddAddressMode = 'map' | 'detect' | 'manual';

const OPTIONS: { mode: AddAddressMode; Icon: typeof Map; title: string; sub: string; primary?: boolean }[] = [
  { mode: 'map', Icon: Map, title: 'Select on map', sub: 'Drop the pin on your exact spot', primary: true },
  { mode: 'detect', Icon: LocateFixed, title: 'Detect my location', sub: 'Use GPS, then fine-tune' },
  { mode: 'manual', Icon: PencilLine, title: 'Enter manually', sub: 'Type in the full address' },
];

export const isAddMode = (v: string | null | undefined): v is AddAddressMode =>
  v === 'map' || v === 'detect' || v === 'manual';

/** `onPick` handles the choice in place; without it each tile links to the address book. */
export function AddAddressChoices({ onPick, onNavigate }: { onPick?: (mode: AddAddressMode) => void; onNavigate?: () => void }) {
  return (
    <div className="flex flex-col gap-[8px]">
      {OPTIONS.map(({ mode, Icon, title, sub, primary }) => {
        const inner = (
          <>
            <span className={`flex size-[40px] shrink-0 items-center justify-center rounded-[12px] ${primary ? 'bg-brand text-white' : 'bg-brand-popup-bg text-brand'}`}>
              <Icon aria-hidden="true" className="size-[19px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-ui text-[14.5px] font-semibold text-heading">{title}</span>
              <span className="block text-[12px] text-ink-muted">{sub}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-[16px] text-brand" />
          </>
        );
        const cls = `flex w-full items-center gap-[12px] rounded-[16px] border bg-white px-[12px] py-[12px] text-left transition-colors hover:bg-[#f5f8ff] ${primary ? 'border-[1.5px] border-brand' : 'border-brand-popup-border'}`;
        return onPick ? (
          <button key={mode} type="button" onClick={() => onPick(mode)} className={cls}>
            {inner}
          </button>
        ) : (
          <Link key={mode} href={`${ROUTES.addresses}?add=${mode}`} onClick={onNavigate} className={cls}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

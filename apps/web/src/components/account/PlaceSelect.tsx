'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X, type LucideIcon } from 'lucide-react';
import { searchPlaces } from '@youmart/shared-client';

// State / City picker for the address form (same idea as the app's PlacePickerSheet): looks like
// an input; opens a searchable list - a sheet on phones, a drop-down on desktop. `allowCustom`
// lets the shopper keep a town that isn't in the list.
export function PlaceSelect({
  id,
  label,
  icon: Icon,
  value,
  options,
  onChange,
  invalid,
  describedBy,
  allowCustom,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
  allowCustom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const results = useMemo(() => searchPlaces(options, query), [options, query]);
  const typed = query.trim();
  const showCustom =
    Boolean(allowCustom) && typed.length >= 2 && !results.some((r) => r.toLowerCase() === typed.toLowerCase());
  // The typed text goes last, so Enter picks the best real match first.
  const items = showCustom ? [...results, typed] : results;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    const t = setTimeout(() => search.current?.focus(), 30);
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div ref={wrap} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-describedby={describedBy}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-[42px] w-full items-center gap-[8px] rounded-[12px] border bg-white pl-[12px] pr-[10px] text-left font-ui text-[14.5px] transition-[border-color,box-shadow] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 lg:h-[50px] lg:rounded-[14px] lg:pl-[14px] lg:text-[15px] ${
          invalid ? 'border-woo-error' : open ? 'border-brand ring-2 ring-brand/20' : 'border-brand-popup-border'
        }`}
      >
        <Icon aria-hidden="true" className={`size-[17px] shrink-0 lg:size-[18px] ${invalid ? 'text-woo-error' : 'text-brand'}`} />
        <span className={`min-w-0 flex-1 truncate ${value ? 'text-ink-input' : 'text-ink-placeholder'}`}>
          {value || `Select ${label.toLowerCase()}`}
        </span>
        <ChevronDown aria-hidden="true" className={`size-[16px] shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <>
          {/* Phone: dimmed backdrop behind the sheet. */}
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[60] bg-[rgba(15,23,42,0.45)] lg:hidden"
          />
          <div
            data-no-autoscroll
            className="fixed inset-x-0 bottom-0 top-[12%] z-[61] flex flex-col rounded-t-[22px] bg-white p-[14px] shadow-2xl lg:absolute lg:inset-x-0 lg:bottom-auto lg:top-[calc(100%+6px)] lg:z-30 lg:max-h-[340px] lg:rounded-[14px] lg:border lg:border-brand-popup-border lg:p-[8px]"
          >
            <div className="mb-[10px] flex items-center justify-between lg:hidden">
              <span className="text-[17px] font-bold text-heading">{label}</span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="p-[4px]">
                <X aria-hidden="true" className="size-[20px] text-heading" />
              </button>
            </div>
            <div className="relative mb-[8px]">
              <Search aria-hidden="true" className="pointer-events-none absolute left-[12px] top-1/2 size-[17px] -translate-y-1/2 text-ink-muted" />
              <input
                ref={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, items.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const v = items[active];
                    if (v) pick(v);
                  } else if (e.key === 'Escape') {
                    setOpen(false);
                  }
                }}
                placeholder={`Search ${label.toLowerCase()}`}
                aria-label={`Search ${label.toLowerCase()}`}
                aria-controls={`${id}-list`}
                autoComplete="off"
                className="h-[44px] w-full rounded-[12px] border-[1.5px] border-brand bg-[#f7fbff] pl-[38px] pr-[12px] font-ui text-[15px] text-ink-input focus:outline-none lg:h-[40px]"
              />
            </div>
            <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {items.map((item, i) => {
                const custom = showCustom && i === items.length - 1;
                const on = !custom && item === value;
                return (
                  <li key={custom ? `custom-${item}` : item} role="option" aria-selected={on} data-i={i}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(item)}
                      className={`flex min-h-[44px] w-full items-center gap-[8px] rounded-[10px] px-[12px] text-left text-[15px] lg:min-h-[38px] lg:text-[14.5px] ${
                        i === active ? 'bg-brand-popup-bg' : ''
                      } ${on ? 'font-bold text-brand' : custom ? 'font-semibold text-brand' : 'text-heading'}`}
                    >
                      {custom ? <Plus aria-hidden="true" className="size-[16px]" /> : null}
                      <span className="flex-1">{custom ? `Use “${item}”` : item}</span>
                      {on ? <Check aria-hidden="true" className="size-[16px]" /> : null}
                    </button>
                  </li>
                );
              })}
              {items.length === 0 ? (
                <li className="py-[18px] text-center text-[14px] text-ink-muted">No match for “{typed}”</li>
              ) : null}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}

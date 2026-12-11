'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Globe } from 'lucide-react';
import { COUNTRIES } from '@youmart/shared-client';
import { Dialog } from '@/components/account/ui';
import { CountryFlag } from '@/components/ui/CountryFlag';
import { IndiaFlag } from '@/components/ui/IndiaFlag';
import { UkFlag } from '@/components/ui/UkFlag';
import { setCountry, useCountry } from '@/lib/country';
import { LANGUAGES, restoreLanguage, setLanguage, type LanguageCode } from '@/lib/translate';

// Language + country, with flags: one picker for the phone header, the desktop top bar and the
// account settings. Language translates the whole site (Google's website translator, as before);
// country is India for now - the others are listed as "Coming soon".

function LanguageFlag({ code, className }: { code: LanguageCode; className: string }) {
  return code === 'en' ? <UkFlag className={className} /> : <IndiaFlag className={className} />;
}

function useLanguage(): [LanguageCode, (next: LanguageCode) => void, boolean] {
  const [code, setCode] = useState<LanguageCode>('en');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setCode(restoreLanguage());
  }, []);
  const choose = (next: LanguageCode) => {
    if (next === code) return;
    setFailed(false);
    setCode(next);
    setLanguage(next).catch(() => {
      setFailed(true);
      setCode('en');
    });
  };
  return [code, choose, failed];
}

export function LocaleDialog({
  open,
  onClose,
  language,
  onLanguage,
}: {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  onLanguage: (code: LanguageCode) => void;
}) {
  const country = useCountry();
  return (
    <Dialog open={open} onClose={onClose} width={460} title="Language & country">
      {/* notranslate: every language keeps its own name. */}
      <div className="notranslate" translate="no">
        <p className="mb-[8px] font-ui text-[12.5px] font-bold uppercase tracking-[0.8px] text-ink-muted">Language</p>
        <div role="radiogroup" aria-label="Language" className="grid grid-cols-2 gap-[8px]">
          {LANGUAGES.map((l) => {
            const on = l.code === language;
            return (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={on}
                lang={l.code}
                onClick={() => {
                  onClose();
                  onLanguage(l.code);
                }}
                className={`flex items-center gap-[8px] rounded-[12px] border px-[10px] py-[9px] text-left ${on ? 'border-brand bg-[#f3f7fe]' : 'border-card-border bg-white hover:border-brand/50'}`}
              >
                <LanguageFlag code={l.code} className="h-[16px] w-[22px] shrink-0 rounded-[2px]" />
                <span className="min-w-0 flex-1">
                  <span className={`block break-words font-ui text-[13.5px] leading-[18px] ${on ? 'font-bold text-brand' : 'font-semibold text-heading'}`}>{l.native}</span>
                  {l.code !== 'en' ? <span className="block text-[11px] text-ink-muted">{l.label}</span> : null}
                </span>
                <span aria-hidden="true" className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-[#c3cfe2]'}`}>
                  {on ? <span className="size-[8px] rounded-full bg-brand" /> : null}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mb-[8px] mt-[18px] font-ui text-[12.5px] font-bold uppercase tracking-[0.8px] text-ink-muted">Country / region</p>
        <div role="radiogroup" aria-label="Country" className="flex flex-col gap-[6px]">
          {COUNTRIES.map((c) => {
            const on = c.code === country;
            return (
              <button
                key={c.code}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={!c.available}
                onClick={() => setCountry(c.code)}
                className={`flex items-center gap-[10px] rounded-[12px] border px-[12px] py-[9px] text-left ${on ? 'border-brand bg-[#f3f7fe]' : 'border-card-border bg-white'} ${c.available ? '' : 'cursor-not-allowed opacity-55'}`}
              >
                <CountryFlag code={c.code} className="h-[16px] w-[24px] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)]" />
                <span className="min-w-0 flex-1 font-ui text-[14px] font-semibold text-heading">{c.name}</span>
                {c.available ? (
                  <span className="text-[12px] text-ink-muted">{c.currency}</span>
                ) : (
                  <span className="rounded-[6px] bg-[#fff4e0] px-[6px] py-[1px] font-ui text-[10.5px] font-bold uppercase text-[#b45309]">Coming soon</span>
                )}
                {c.available ? (
                  <span aria-hidden="true" className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-[#c3cfe2]'}`}>
                    {on ? <span className="size-[8px] rounded-full bg-brand" /> : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-[10px] text-[12px] text-ink-muted">YouMart delivers across India. More countries are coming soon.</p>
      </div>
    </Dialog>
  );
}

/**
 * The trigger. `pill`: the phone header (flag + language code). `bar`: the desktop top bar.
 * `row`: an account-settings row.
 */
export function LocaleButton({ variant, className = '' }: { variant: 'pill' | 'bar' | 'row'; className?: string }) {
  const [open, setOpen] = useState(false);
  const [language, chooseLanguage, failed] = useLanguage();
  const country = useCountry();
  const lang = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];
  const countryName = COUNTRIES.find((c) => c.code === country)?.name ?? 'India';

  const trigger =
    variant === 'pill' ? (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Language ${lang.label}, country ${countryName}. Change`}
        className={`notranslate flex shrink-0 items-center gap-[4px] rounded-[12px] border border-brand-popup-border bg-brand-popup-bg px-[8px] py-[7px] font-ui text-[12.5px] font-bold uppercase text-brand ${className}`}
        translate="no"
      >
        <CountryFlag code={country} className="h-[13px] w-[19px] rounded-[2px]" />
        {lang.code}
        <ChevronDown aria-hidden="true" className="size-[13px]" />
      </button>
    ) : variant === 'bar' ? (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Language ${lang.label}, country ${countryName}. Change`}
        className={`notranslate flex h-[38px] items-center gap-[6px] rounded-lang bg-white pl-[10px] pr-[14px] font-ui text-[15px] leading-[25.6px] text-brand ${className}`}
        translate="no"
      >
        <CountryFlag code={country} className="h-[16px] w-[24px] rounded-[2px]" />
        <span>{lang.native}</span>
        <span className="text-ink-muted">·</span>
        <span>{countryName}</span>
        <ChevronDown aria-hidden="true" className="size-[14px] text-ink-muted" />
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group flex w-full items-center gap-[12px] text-left ${className}`}
      >
        <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-[#e8f1ff]">
          <Globe aria-hidden="true" className="size-[19px] text-brand" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-ui text-[15px] font-semibold text-heading group-hover:text-brand">Language & country</span>
          <span className="notranslate flex items-center gap-[6px] text-[12.5px] text-ink-muted" translate="no">
            <CountryFlag code={country} className="h-[11px] w-[16px] rounded-[1px]" />
            {lang.native} · {countryName}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-[18px] text-ink-muted" />
      </button>
    );

  return (
    <>
      {trigger}
      {failed ? (
        <p role="status" className="sr-only">
          Translation is unavailable right now
        </p>
      ) : null}
      <LocaleDialog open={open} onClose={() => setOpen(false)} language={language} onLanguage={chooseLanguage} />
    </>
  );
}

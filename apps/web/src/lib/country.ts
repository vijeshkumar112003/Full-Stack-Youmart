'use client';

// The shopper's country (kept in this browser). India is the only live country for now, so the
// picker only lets India be chosen; the rest show as "Coming soon".
import { useSyncExternalStore } from 'react';
import { COUNTRIES, DEFAULT_COUNTRY, type CountryCode } from '@youmart/shared-client';

const KEY = 'ym.country.v1';
const listeners = new Set<() => void>();

function read(): CountryCode {
  try {
    const saved = window.localStorage.getItem(KEY);
    const found = COUNTRIES.find((c) => c.code === saved && c.available);
    return found ? found.code : DEFAULT_COUNTRY;
  } catch {
    return DEFAULT_COUNTRY;
  }
}

export function setCountry(code: CountryCode): void {
  if (!COUNTRIES.some((c) => c.code === code && c.available)) return;
  try {
    window.localStorage.setItem(KEY, code);
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

export function useCountry(): CountryCode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => DEFAULT_COUNTRY,
  );
}

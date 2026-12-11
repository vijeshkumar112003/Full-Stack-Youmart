import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  APP_LANGUAGES,
  COUNTRIES,
  DEFAULT_COUNTRY,
  type AppLanguageCode,
  type CountryCode,
} from '@youmart/shared-client';
import { DICTIONARIES } from '@/lib/i18n';

// The shopper's app language + country, kept on this phone. Every screen that uses `useT()`
// re-renders straight away when the language changes - no restart.
const KEY = 'ym.locale.v1';

interface LocaleState {
  language: AppLanguageCode;
  country: CountryCode;
}

let state: LocaleState = { language: 'en', country: DEFAULT_COUNTRY };
const listeners = new Set<() => void>();

function emit(next: LocaleState) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

// Restore the saved choice at start-up.
AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<LocaleState>;
    const language = APP_LANGUAGES.find((l) => l.code === saved.language)?.code ?? 'en';
    const country =
      COUNTRIES.find((c) => c.code === saved.country && c.available)?.code ?? DEFAULT_COUNTRY;
    state = { language, country };
    listeners.forEach((l) => l());
  })
  .catch(() => {});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLocale(): LocaleState {
  return useSyncExternalStore(subscribe, () => state);
}

export function setAppLanguage(language: AppLanguageCode): void {
  if (language !== state.language) emit({ ...state, language });
}

export function setAppCountry(country: CountryCode): void {
  if (!COUNTRIES.some((c) => c.code === country && c.available)) return;
  if (country !== state.country) emit({ ...state, country });
}

/** `t('Shop by category')` -> the text in the chosen language (English when not translated yet). */
export function useT(): (english: string) => string {
  const { language } = useLocale();
  return useCallback(
    (english: string) =>
      language === 'en' ? english : (DICTIONARIES[language][english] ?? english),
    [language],
  );
}

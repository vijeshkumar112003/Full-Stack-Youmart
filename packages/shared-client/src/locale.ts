// Language + country choices, shared by the website and the app.

/** The shopping languages (English + the main South/North Indian languages). */
export const APP_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
] as const;

export type AppLanguageCode = (typeof APP_LANGUAGES)[number]['code'];

/**
 * Where YouMart delivers. India is the only live country; the rest are shown as "Coming soon"
 * and can't be picked yet.
 */
export const COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳', currency: '₹ INR', available: true },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', currency: 'AED', available: false },
  { code: 'US', name: 'United States', flag: '🇺🇸', currency: 'USD', available: false },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', currency: 'GBP', available: false },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', currency: 'SGD', available: false },
] as const;

export type CountryCode = (typeof COUNTRIES)[number]['code'];

export const DEFAULT_COUNTRY: CountryCode = 'IN';

import en from './locales/en';
import hi from './locales/hi';

export type Lang = 'en' | 'hi';

export const dictionaries: Record<Lang, Record<string, string>> = { en, hi };

export function translate(lang: Lang, key: string): string {
  return dictionaries[lang]?.[key] ?? en[key] ?? key;
}

export const LANGUAGES: { value: Lang; label: string; native: string }[] = [
  { value: 'en', label: 'English', native: 'English' },
  { value: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

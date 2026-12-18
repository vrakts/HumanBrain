import type { Gender } from '../content/types';
import { el } from './el';
import { en, type TextKey } from './en';

export type { TextKey };
export type Locale = 'en' | 'el';
export const LOCALES: readonly Locale[] = ['en', 'el'];

const DICTS: Record<Locale, Record<TextKey, string>> = { en, el };

export type Params = Record<string, string | number>;

/** Picks gender variants "[a|b]" and fills "{param}" placeholders. */
export function format(template: string, params: Params = {}, gender: Gender = 'm'): string {
  return template
    .replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, m: string, f: string) => (gender === 'f' ? f : m))
    .replace(/\{(\w+)\}/g, (all, k: string) => (k in params ? String(params[k]) : all));
}

export function translate(locale: Locale, key: TextKey, params?: Params, gender?: Gender): string {
  const s = DICTS[locale][key] ?? en[key] ?? key;
  return format(s, params, gender);
}

/** True when the key exists (for ids built at runtime). */
export function hasText(key: string): key is TextKey {
  return key in en;
}

export function dictionary(locale: Locale): Record<TextKey, string> {
  return DICTS[locale];
}

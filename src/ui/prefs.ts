// UI preferences (not part of a life): language and appearance.

import type { Locale } from '../i18n';

export type Theme = 'auto' | 'light' | 'dark';

export interface Prefs {
  locale: Locale;
  theme: Theme;
}

const KEY = 'human-brain-prefs';
const DEFAULTS: Prefs = { locale: 'en', theme: 'auto' };

export function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return {
      locale: p.locale === 'el' ? 'el' : 'en',
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'auto',
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Private mode: preferences just won't persist.
  }
}

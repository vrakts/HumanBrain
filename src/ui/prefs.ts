// UI preferences (not part of a life): language and appearance.

import type { Locale } from '../i18n';

export type Theme = 'auto' | 'light' | 'dark';

export interface Prefs {
  locale: Locale;
  theme: Theme;
  /** Sound effects on. */
  sound: boolean;
  /** The introduction was shown (or skipped). */
  introSeen: boolean;
}

const KEY = 'human-brain-prefs';
const DEFAULTS: Prefs = { locale: 'en', theme: 'auto', sound: true, introSeen: false };

export function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return {
      locale: p.locale === 'el' ? 'el' : 'en',
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'auto',
      sound: p.sound !== false,
      introSeen: p.introSeen === true,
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

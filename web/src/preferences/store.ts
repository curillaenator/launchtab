import { THEME_IDS, type ThemeId } from '@launchtab/ui/themes';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const MODES = ['system', 'light', 'dark'] as const;
export type Mode = (typeof MODES)[number];

export const LANGUAGES = ['ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Этот же ключ читает встроенный скрипт в index.html. */
export const PREFERENCES_KEY = 'launchtab:preferences';

export interface Preferences {
  theme: ThemeId;
  mode: Mode;
  language: Language;
}

interface PreferencesStore extends Preferences {
  setTheme: (theme: ThemeId) => void;
  setMode: (mode: Mode) => void;
  setLanguage: (language: Language) => void;
}

function oneOf<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return values.find((item) => item === value) ?? fallback;
}

/** Сохранённое значение могло устареть или испортиться: неизвестное заменяется текущим. */
export function sanitizePreferences(saved: unknown, fallback: Preferences): Preferences {
  const value = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<
    Record<keyof Preferences, unknown>
  >;

  return {
    theme: oneOf(THEME_IDS, value.theme, fallback.theme),
    mode: oneOf(MODES, value.mode, fallback.mode),
    language: oneOf(LANGUAGES, value.language, fallback.language),
  };
}

export const usePreferences = create<PreferencesStore>()(
  persist(
    (set) => ({
      theme: 'classic',
      mode: 'system',
      language: navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en',
      setTheme: (theme) => set({ theme }),
      setMode: (mode) => set({ mode }),
      setLanguage: (language) => set({ language }),
    }),
    {
      name: PREFERENCES_KEY,
      version: 1,
      partialize: ({ theme, mode, language }) => ({ theme, mode, language }),
      merge: (saved, current) => ({ ...current, ...sanitizePreferences(saved, current) }),
    },
  ),
);

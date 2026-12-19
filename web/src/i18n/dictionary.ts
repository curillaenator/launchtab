import type { ThemeId } from '@launchtab/ui/themes';
import type { Language, Mode } from '@/preferences/store';

interface Dictionary {
  navigation: string;
  settings: { title: string; description: string; close: string; theme: string; mode: string; language: string };
  themes: Record<ThemeId, string>;
  modes: Record<Mode, string>;
  tabs: { empty: string };
  notes: { empty: string };
  notFound: { title: string; home: string };
}

export const LANGUAGE_NAMES: Record<Language, string> = { ru: 'Русский', en: 'English' };

/** Пропущенный перевод станет ошибкой типов. */
export const DICTIONARIES: Record<Language, Dictionary> = {
  ru: {
    navigation: 'Разделы',
    settings: {
      title: 'Настройки',
      description: 'Внешний вид и язык. Сохраняются в этом браузере.',
      close: 'Закрыть',
      theme: 'Тема',
      mode: 'Режим',
      language: 'Язык',
    },
    themes: {
      classic: 'Классика',
      wine: 'Вино',
      yellow: 'Подсолнух',
      radioactive: 'Зелень',
      awesome: 'Малина',
      violet: 'Фиалка',
      sunset: 'Закат',
      mint: 'Мята',
    },
    modes: { system: 'Как в системе', light: 'Светлый', dark: 'Тёмный' },
    tabs: { empty: 'Здесь появятся группы сохранённых ссылок.' },
    notes: { empty: 'Здесь появятся спейсы и заметки.' },
    notFound: { title: 'Страница не найдена', home: 'На главную' },
  },
  en: {
    navigation: 'Sections',
    settings: {
      title: 'Settings',
      description: 'Appearance and language. Saved in this browser.',
      close: 'Close',
      theme: 'Theme',
      mode: 'Mode',
      language: 'Language',
    },
    themes: {
      classic: 'Classic',
      wine: 'Wine',
      yellow: 'Sunflower',
      radioactive: 'Green',
      awesome: 'Raspberry',
      violet: 'Violet',
      sunset: 'Sunset',
      mint: 'Mint',
    },
    modes: { system: 'System', light: 'Light', dark: 'Dark' },
    tabs: { empty: 'Your link groups will appear here.' },
    notes: { empty: 'Your spaces and notes will appear here.' },
    notFound: { title: 'Page not found', home: 'Go home' },
  },
};

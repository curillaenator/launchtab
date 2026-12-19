import type { ThemeId } from '@launchtab/ui/themes';
import type { AccountError } from '@/account/store';
import type { Language, Mode } from '@/preferences/store';

interface Dictionary {
  navigation: string;
  settings: { title: string; description: string; close: string; theme: string; mode: string; language: string };
  account: {
    title: string;
    description: string;
    signIn: string;
    signInWithGoogle: string;
    signOut: string;
    hideError: string;
    errors: Record<AccountError, string>;
  };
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
      description: 'Внешний вид, язык и аккаунт.',
      close: 'Закрыть',
      theme: 'Тема',
      mode: 'Режим',
      language: 'Язык',
    },
    account: {
      title: 'Аккаунт',
      description: 'Без входа настройки хранятся только в этом браузере.',
      signIn: 'Войти',
      signInWithGoogle: 'Войти через Google',
      signOut: 'Выйти',
      hideError: 'Скрыть',
      errors: {
        signIn: 'Не удалось войти. Проверьте сеть и разрешение на всплывающие окна.',
        signOut: 'Не удалось выйти. Попробуйте ещё раз.',
        sync: 'Настройки не сохранились в профиле. Перезагрузите страницу.',
      },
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
      description: 'Appearance, language and account.',
      close: 'Close',
      theme: 'Theme',
      mode: 'Mode',
      language: 'Language',
    },
    account: {
      title: 'Account',
      description: 'Without an account, settings stay in this browser only.',
      signIn: 'Sign in',
      signInWithGoogle: 'Sign in with Google',
      signOut: 'Sign out',
      hideError: 'Dismiss',
      errors: {
        signIn: 'Could not sign in. Check your connection and allow pop-ups.',
        signOut: 'Could not sign out. Please try again.',
        sync: 'Settings were not saved to your profile. Reload the page.',
      },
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

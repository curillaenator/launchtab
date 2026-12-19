import { createProfile, updatePreferences, watchPreferences, type UserStore } from '@launchtab/firebase';
import { DICTIONARIES } from '@/i18n/dictionary';
import { sanitizePreferences, usePreferences, type Preferences } from '@/preferences/store';

const pick = ({ theme, mode, language, background }: Preferences): Preferences => ({
  theme,
  mode,
  language,
  background,
});

const isSame = (a: Preferences, b: Preferences) =>
  a.theme === b.theme && a.mode === b.mode && a.language === b.language && a.background === b.background;

const STARTER_LINKS = {
  google: { title: 'Google', url: 'https://www.google.com' },
  gmail: { title: 'Gmail', url: 'https://mail.google.com' },
  youtube: { title: 'YouTube', url: 'https://www.youtube.com' },
};

interface Handlers {
  /** Профиль загружен или создан, можно читать остальные данные. При ошибке тоже: её покажут сами страницы. */
  onReady: (lastSpaceId: string | null) => void;
  onError: () => void;
}

/**
 * Связывает настройки браузера с профилем. Настройки профиля главнее; если профиля ещё нет,
 * он создаётся из настроек браузера вместе со стартовым набором. Возвращает функцию отписки.
 */
export function syncProfile(store: UserStore, { onReady, onError }: Handlers): () => void {
  // Что лежит в профиле. null, пока он не загружен: до этого менять его нельзя
  let saved: Preferences | null = null;
  let isCreating = false;

  const fail = () => {
    onReady(null);
    onError();
  };

  const stopProfile = watchPreferences(
    store,
    (profile) => {
      const current = pick(usePreferences.getState());
      if (profile) {
        saved = sanitizePreferences(profile, current);
        if (!isSame(saved, current)) usePreferences.setState(saved);
        onReady(profile.lastSpaceId);
      } else if (!isCreating) {
        isCreating = true;
        const starterSet = { ...DICTIONARIES[current.language].starterSet, links: STARTER_LINKS };
        createProfile(store, current, starterSet).catch(fail);
      }
    },
    fail,
  );

  const stopBrowser = usePreferences.subscribe((state) => {
    const current = pick(state);
    if (!saved || isSame(saved, current)) return;
    saved = current;
    updatePreferences(store, current).catch(onError);
  });

  return () => {
    stopProfile();
    stopBrowser();
  };
}

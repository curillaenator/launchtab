import { createPreferences, updatePreferences, watchPreferences, type UserStore } from '@launchtab/firebase';
import { sanitizePreferences, usePreferences, type Preferences } from '@/preferences/store';

const pick = ({ theme, mode, language }: Preferences): Preferences => ({ theme, mode, language });

const isSame = (a: Preferences, b: Preferences) =>
  a.theme === b.theme && a.mode === b.mode && a.language === b.language;

/**
 * Связывает настройки браузера с профилем. Настройки профиля главнее; если профиля ещё нет,
 * он создаётся из настроек браузера. Возвращает функцию отписки.
 */
export function syncProfile(store: UserStore, onError: () => void): () => void {
  // Что лежит в профиле. null, пока он не загружен: до этого менять его нельзя
  let saved: Preferences | null = null;

  const stopProfile = watchPreferences(
    store,
    (profile) => {
      const current = pick(usePreferences.getState());
      if (profile) {
        saved = sanitizePreferences(profile, current);
        if (!isSame(saved, current)) usePreferences.setState(saved);
      } else if (!saved) {
        saved = current;
        createPreferences(store, { ...current, background: null, lastSpaceId: null }).catch(onError);
      }
    },
    onError,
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

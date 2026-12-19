import {
  createProfile,
  readLegacyProfile,
  updatePreferences,
  watchPreferences,
  type LegacyProfile,
  type UserStore,
} from '@launchtab/firebase';
import { DICTIONARIES } from '@/i18n/dictionary';
import { resetMigration, useMigration } from '@/migration/store';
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

type StarterNames = Record<'groupName' | 'spaceName', string>;

interface Handlers {
  /** Профиль загружен или создан, можно читать остальные данные. При ошибке тоже: её покажут сами страницы. */
  onReady: (lastSpaceId: string | null) => void;
  onError: () => void;
}

/**
 * Связывает настройки браузера с профилем. Настройки профиля главнее; если профиля ещё нет,
 * он создаётся из данных старого приложения, а у нового человека из настроек браузера и стартового набора.
 * Возвращает функцию отписки.
 */
export function syncProfile(store: UserStore, { onReady, onError }: Handlers): () => void {
  // Что лежит в профиле. null, пока он не загружен: до этого менять его нельзя
  let saved: Preferences | null = null;
  let isCreating = false;
  const stopped = new AbortController();

  const fail = () => {
    onReady(null);
    onError();
  };

  async function create() {
    const current = pick(usePreferences.getState());
    const starterSet = { ...DICTIONARIES[current.language].starterSet, links: STARTER_LINKS };
    let legacy: LegacyProfile | null;
    try {
      legacy = await readLegacyProfile(store);
      if (stopped.signal.aborted) return;
      if (legacy) return await moveFrom(legacy, current, starterSet);
    } catch {
      // Открыть приложение нельзя: человек увидел бы его пустым
      if (!stopped.signal.aborted) useMigration.setState({ status: 'failed', retry: create });
      return;
    }
    await createProfile(store, current, starterSet).catch(fail);
  }

  async function moveFrom(legacy: LegacyProfile, current: Preferences, { groupName, spaceName }: StarterNames) {
    useMigration.setState({ status: 'running', done: 0, total: 0 });
    // Вместе со схемой редактора: тем, кто уже перенесён, этот код не нужен
    const { migrate } = await import('@/migration/migrate');
    const problems = await migrate(store, legacy, {
      current,
      starter: {
        groups: [{ name: groupName, links: Object.values(STARTER_LINKS).map((link) => ({ ...link, iconUrl: null })) }],
        spaces: [{ id: 'personal', name: spaceName, createdAt: null }],
      },
      signal: stopped.signal,
      onProgress: (done, total) => useMigration.setState({ done, total }),
    });
    if (!stopped.signal.aborted) useMigration.setState({ problems });
  }

  const stopProfile = watchPreferences(
    store,
    (profile) => {
      const current = pick(usePreferences.getState());
      if (profile) {
        saved = sanitizePreferences(profile, current);
        if (!isSame(saved, current)) usePreferences.setState(saved);
        useMigration.setState({ status: 'idle' });
        onReady(profile.lastSpaceId);
      } else if (!isCreating) {
        isCreating = true;
        void create();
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
    stopped.abort();
    resetMigration();
    stopProfile();
    stopBrowser();
  };
}

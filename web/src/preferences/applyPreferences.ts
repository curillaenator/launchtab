import { useSyncExternalStore } from 'react';
import { usePreferences, type Mode, type Preferences } from './store';

const DARK_QUERY = '(prefers-color-scheme: dark)';

const isDarkMode = (mode: Mode) => mode === 'dark' || (mode === 'system' && matchMedia(DARK_QUERY).matches);

function apply({ theme, mode, language, background }: Preferences) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.lang = language;
  if (background) root.dataset.background = background;
  else delete root.dataset.background;
  root.classList.toggle('dark', isDarkMode(mode));
}

/** Держит атрибуты <html> в соответствии с настройками и темой системы. Возвращает функцию отписки. */
export function syncPreferences(): () => void {
  const applyCurrent = () => apply(usePreferences.getState());
  const systemTheme = matchMedia(DARK_QUERY);

  applyCurrent();
  const unsubscribe = usePreferences.subscribe(applyCurrent);
  systemTheme.addEventListener('change', applyCurrent);

  return () => {
    unsubscribe();
    systemTheme.removeEventListener('change', applyCurrent);
  };
}

function onSystemThemeChange(listener: () => void) {
  const systemTheme = matchMedia(DARK_QUERY);
  systemTheme.addEventListener('change', listener);
  return () => systemTheme.removeEventListener('change', listener);
}

/** Для случаев, когда от темы зависят не стили, а что загружать. Стилям достаточно варианта dark:. */
export function useIsDark(): boolean {
  const mode = usePreferences((state) => state.mode);
  return useSyncExternalStore(onSystemThemeChange, () => isDarkMode(mode));
}

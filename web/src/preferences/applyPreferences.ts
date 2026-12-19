import { usePreferences, type Preferences } from './store';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function apply({ theme, mode, language, background }: Preferences) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.lang = language;
  if (background) root.dataset.background = background;
  else delete root.dataset.background;
  root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && matchMedia(DARK_QUERY).matches));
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

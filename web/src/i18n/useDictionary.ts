import { usePreferences } from '@/preferences/store';
import { DICTIONARIES } from './dictionary';

export function useDictionary() {
  return DICTIONARIES[usePreferences((state) => state.language)];
}

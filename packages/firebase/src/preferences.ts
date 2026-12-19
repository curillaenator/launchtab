import { onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import type { Preferences, Values } from './entities';
import { created, paths, readEntity, updated, type UserStore } from './store';

/**
 * null приходит, только когда сервер подтвердил, что настроек нет.
 * Пустой кэш без сети этого не означает.
 */
export function watchPreferences(
  store: UserStore,
  onData: (preferences: Preferences | null) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    paths(store).preferences,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.exists() || !snapshot.metadata.fromCache) onData(readEntity<Preferences>(snapshot));
    },
    onError,
  );
}

export async function createPreferences(store: UserStore, values: Values<Preferences>) {
  await setDoc(paths(store).preferences, { ...values, ...created() });
}

export async function updatePreferences(store: UserStore, values: Partial<Values<Preferences>>) {
  await updateDoc(paths(store).preferences, { ...values, ...updated() });
}

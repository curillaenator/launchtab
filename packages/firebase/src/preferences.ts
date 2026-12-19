import { doc, getDocFromServer, onSnapshot, runTransaction, updateDoc, type Transaction } from 'firebase/firestore';
import type { Link, Preferences, Values } from './entities';
import { orderAt, ordersFor } from './order';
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

/** Названия на языке пользователя. Ключи ссылок становятся их ID. */
export interface StarterSet {
  groupName: string;
  links: Record<string, Pick<Link, 'title' | 'url'>>;
  spaceName: string;
}

const STARTER_GROUP_ID = 'home';
const STARTER_SPACE_ID = 'personal';

/**
 * Записывает профиль целиком или не записывает совсем.
 * При одновременном входе на двух устройствах второе увидит готовый профиль и ничего не запишет.
 */
export async function createProfileOnce(store: UserStore, write: (transaction: Transaction) => void) {
  const { preferences } = paths(store);

  await runTransaction(store.db, async (transaction) => {
    if (!(await transaction.get(preferences)).exists()) write(transaction);
  }).catch(async (error: unknown) => {
    // Профиль появился между чтением и записью. Правила отклоняют такую запись раньше, чем сработает повтор
    if (!(await getDocFromServer(preferences)).exists()) throw error;
  });
}

/** Первый вход: настройки, группа со ссылками и пустой спейс. */
export async function createProfile(
  store: UserStore,
  values: Omit<Values<Preferences>, 'lastSpaceId'>,
  { groupName, links, spaceName }: StarterSet,
) {
  const { preferences, linkGroups, links: linksRef, spaces } = paths(store);
  const orders = ordersFor(Object.keys(links).length);

  await createProfileOnce(store, (transaction) => {
    transaction.set(preferences, { ...values, lastSpaceId: STARTER_SPACE_ID, ...created() });
    transaction.set(doc(linkGroups, STARTER_GROUP_ID), { name: groupName, order: orderAt([], 0), ...created() });
    transaction.set(doc(spaces, STARTER_SPACE_ID), { name: spaceName, order: orderAt([], 0), ...created() });
    Object.entries(links).forEach(([id, link], index) => {
      const place = { groupId: STARTER_GROUP_ID, order: orders[index] };
      transaction.set(doc(linksRef, id), { ...link, ...place, iconUrl: null, ...created() });
    });
  });
}

export async function updatePreferences(store: UserStore, values: Partial<Values<Preferences>>) {
  await updateDoc(paths(store).preferences, { ...values, ...updated() });
}

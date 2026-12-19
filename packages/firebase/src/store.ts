import {
  Bytes,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Query,
} from 'firebase/firestore';

/** База и её владелец: все личные данные лежат внутри users/{uid}. */
export interface UserStore {
  db: Firestore;
  uid: string;
}

export function paths({ db, uid }: UserStore) {
  const user = doc(db, 'users', uid);

  return {
    preferences: doc(user, 'preferences', 'main'),
    linkGroups: collection(user, 'linkGroups'),
    links: collection(user, 'links'),
    spaces: collection(user, 'spaces'),
    notes: collection(user, 'notes'),
    noteBodies: collection(user, 'noteBodies'),
    noteImages: collection(user, 'noteImages'),
    vault: doc(user, 'vault', 'main'),
  };
}

/** ID создаётся в браузере до записи, поэтому новый документ можно показать, не дожидаясь сервера. */
export const newId = ({ db }: UserStore) => doc(collection(db, 'ids')).id;

export const publishedNoteRef = (db: Firestore, noteId: string) => doc(db, 'publishedNotes', noteId);
export const publishedImagesRef = (db: Firestore, noteId: string) => collection(db, 'publishedNotes', noteId, 'images');

export const created = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
export const updated = () => ({ updatedAt: serverTimestamp() });

function fromStored(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Bytes) return value.toUint8Array();
  if (Array.isArray(value)) return value.map(fromStored);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fromStored(item)]));
  }
  return value;
}

/** Время сервера, пока запись не подтверждена, заменяется местным. */
export function readEntity<T>(snapshot: DocumentSnapshot): T | null {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return data ? ({ ...(fromStored(data) as object), id: snapshot.id } as T) : null;
}

export function watchList<T>(query: Query, onData: (items: T[]) => void, onError: (error: Error) => void) {
  return onSnapshot(query, (snapshot) => onData(snapshot.docs.map((item) => readEntity<T>(item)!)), onError);
}

// Запас до предела Firestore в 500 операций на пакет
const BATCH_SIZE = 450;

/**
 * Удаляет документы пакетами. Родителя нужно передавать последним: если удаление
 * прервётся, он останется виден и его можно будет удалить снова.
 * Пакеты не ждут друг друга: Firestore отправляет их по порядку, а без сети ожидание не закончилось бы.
 */
export async function deleteAll(db: Firestore, refs: DocumentReference[]) {
  const commits: Promise<void>[] = [];
  for (let start = 0; start < refs.length; start += BATCH_SIZE) {
    const batch = writeBatch(db);
    refs.slice(start, start + BATCH_SIZE).forEach((ref) => batch.delete(ref));
    commits.push(batch.commit());
  }
  await Promise.all(commits);
}

/** Документ Firestore вмещает 1 МиБ, часть уходит на остальные поля. */
export const MAX_BINARY_SIZE = 1_000_000;

export class ContentTooLargeError extends Error {
  override name = 'ContentTooLargeError';
}

export function toStoredBytes(data: Uint8Array): Bytes {
  if (data.byteLength > MAX_BINARY_SIZE) {
    throw new ContentTooLargeError(`Размер ${data.byteLength} байт больше предела ${MAX_BINARY_SIZE}`);
  }
  return Bytes.fromUint8Array(data);
}

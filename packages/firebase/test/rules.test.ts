import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { describe, test } from 'vitest';
import { setupFirestore } from './environment';

const { anonymous, user, seed } = await setupFirestore('demo-rules');

const now = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
const bytes = (size: number) => Bytes.fromUint8Array(new Uint8Array(size));
const wrappedKey = (iterations = 600_000) => ({
  kdf: 'PBKDF2-SHA-256',
  iterations,
  salt: bytes(16),
  iv: bytes(12),
  key: bytes(48),
});
const image = { mimeType: 'image/webp', data: bytes(10), width: 4, height: 3 };

const VALID: Record<string, DocumentData> = {
  'preferences/main': { theme: 'mint', mode: 'dark', language: 'ru', background: null, lastSpaceId: null },
  'linkGroups/g1': { name: 'Работа', order: 'a0' },
  'links/l1': { groupId: 'g1', title: 'Почта', url: 'https://example.com', iconUrl: null, order: 'a0' },
  'spaces/s1': { name: 'Личное', order: 'a0' },
  'notes/n1': { spaceId: 's1', parentId: null, title: 'Заметка', order: 'a0', isLocked: false, publishedAt: null },
  'noteBodies/n1': { content: bytes(10), schemaVersion: 1 },
  'noteImages/i1': { ...image, noteId: 'n1' },
  'vault/main': { version: 1, keyId: 'k1', password: wrappedKey(), recovery: wrappedKey() },
};

const published = { ownerId: 'anna', title: 'Справка', content: bytes(10), schemaVersion: 1 };

const anna = () => user('anna').db;
const boris = () => user('boris').db;

describe.each(Object.entries(VALID))('users/{uid}/%s', (path, data) => {
  const full = `users/anna/${path}`;

  test('владелец создаёт, читает и обновляет', async () => {
    await assertSucceeds(setDoc(doc(anna(), full), { ...data, ...now() }));
    await assertSucceeds(getDoc(doc(anna(), full)));
    await assertSucceeds(getDocs(collection(anna(), `users/anna/${path.split('/')[0]}`)));
    await assertSucceeds(updateDoc(doc(anna(), full), { updatedAt: serverTimestamp() }));
  });

  test('чужой пользователь и гость не читают и не пишут', async () => {
    await seed((db) => setDoc(doc(db, full), { ...data, createdAt: Timestamp.now(), updatedAt: Timestamp.now() }));

    for (const db of [boris(), anonymous()]) {
      await assertFails(getDoc(doc(db, full)));
      await assertFails(getDocs(collection(db, `users/anna/${path.split('/')[0]}`)));
      await assertFails(setDoc(doc(db, full), { ...data, ...now() }));
      await assertFails(updateDoc(doc(db, full), { updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, full)));
    }
  });

  test('лишние, пропущенные и неверные поля отклоняются', async () => {
    const ref = doc(anna(), full);
    await assertFails(setDoc(ref, { ...data, ...now(), extra: 1 }));
    for (const key of Object.keys(data)) {
      const rest = Object.fromEntries(Object.entries(data).filter(([name]) => name !== key));
      await assertFails(setDoc(ref, { ...rest, ...now() }));
      await assertFails(setDoc(ref, { ...data, [key]: [1], ...now() }));
    }
  });

  test('время ставит сервер, дата создания не меняется', async () => {
    const ref = doc(anna(), full);
    const past = Timestamp.fromMillis(1_000_000);
    await assertFails(setDoc(ref, { ...data, createdAt: past, updatedAt: past }));
    // Перенос старых данных сохраняет прежнюю дату создания
    await assertSucceeds(setDoc(ref, { ...data, createdAt: past, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, now()));
  });
});

describe('удаление', () => {
  test.each(Object.keys(VALID).filter((path) => path !== 'vault/main'))('владелец удаляет %s', async (path) => {
    await seed((db) => setDoc(doc(db, `users/anna/${path}`), { a: 1 }));
    await assertSucceeds(deleteDoc(doc(anna(), `users/anna/${path}`)));
  });
});

describe('vault', () => {
  const ref = () => doc(anna(), 'users/anna/vault/main');
  const create = () => setDoc(ref(), { ...VALID['vault/main'], ...now() });

  test('смена пароля разрешена, удаление и смена ключа данных запрещены', async () => {
    await assertSucceeds(create());
    await assertSucceeds(updateDoc(ref(), { password: wrappedKey(700_000), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(), { keyId: 'k2', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(ref()));
  });

  test('слабые параметры отклоняются', async () => {
    await assertSucceeds(create());
    await assertFails(updateDoc(ref(), { password: wrappedKey(599_999), updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref(), { password: { ...wrappedKey(), salt: bytes(8) }, updatedAt: serverTimestamp() }),
    );
  });

  test('другие документы в vault и preferences создать нельзя', async () => {
    await assertFails(setDoc(doc(anna(), 'users/anna/vault/other'), { ...VALID['vault/main'], ...now() }));
    await assertFails(setDoc(doc(anna(), 'users/anna/preferences/other'), { ...VALID['preferences/main'], ...now() }));
  });
});

describe('publishedNotes', () => {
  const path = 'publishedNotes/n1';
  const seedNote = () =>
    seed(async (db) => {
      await setDoc(doc(db, 'users/anna/notes/n1'), { title: 'Заметка' });
      await setDoc(doc(db, path), { ...published, createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
      await setDoc(doc(db, `${path}/images/i1`), image);
    });

  test('гость читает заметку и картинку по ID, но не получает список', async () => {
    await seedNote();
    for (const db of [anonymous(), boris()]) {
      await assertSucceeds(getDoc(doc(db, path)));
      await assertSucceeds(getDoc(doc(db, `${path}/images/i1`)));
      await assertFails(getDocs(collection(db, 'publishedNotes')));
      await assertFails(getDocs(collection(db, `${path}/images`)));
    }
    await assertFails(getDocs(collection(anna(), 'publishedNotes')));
  });

  test('публикует только автор и только свою заметку', async () => {
    await assertFails(setDoc(doc(anna(), path), { ...published, ...now() }));
    await seed((db) => setDoc(doc(db, 'users/anna/notes/n1'), { title: 'Заметка' }));

    await assertFails(setDoc(doc(boris(), path), { ...published, ...now() }));
    await assertFails(setDoc(doc(boris(), path), { ...published, ownerId: 'boris', ...now() }));
    await assertFails(setDoc(doc(anonymous(), path), { ...published, ...now() }));
    await assertSucceeds(setDoc(doc(anna(), path), { ...published, ...now() }));
  });

  test('чужую публикацию нельзя изменить, присвоить и удалить', async () => {
    await seedNote();
    await seed((db) => setDoc(doc(db, 'users/boris/notes/n1'), { title: 'Та же заметка' }));

    for (const db of [boris(), anonymous()]) {
      await assertFails(updateDoc(doc(db, path), { title: 'x', updatedAt: serverTimestamp() }));
      await assertFails(updateDoc(doc(db, path), { ownerId: 'boris', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, path)));
      await assertFails(setDoc(doc(db, `${path}/images/i2`), { ...image, ...now() }));
      await assertFails(deleteDoc(doc(db, `${path}/images/i1`)));
    }
  });

  test('автор управляет картинками публикации', async () => {
    await seedNote();
    await assertSucceeds(setDoc(doc(anna(), `${path}/images/i2`), { ...image, ...now() }));
    await assertFails(setDoc(doc(anna(), `${path}/images/i3`), { ...image, mimeType: 'text/html', ...now() }));
    await assertSucceeds(getDocs(collection(anna(), `${path}/images`)));
    await assertSucceeds(deleteDoc(doc(anna(), `${path}/images/i1`)));
  });
});

describe('старые коллекции', () => {
  test('документы открываются по ID, списки закрыты', async () => {
    await seed(async (db) => {
      await setDoc(doc(db, 'users/anna'), { name: 'Анна' });
      await setDoc(doc(db, 'bookmarks/anna'), { bookmarks: [] });
      for (const name of ['spaces', 'units', 'notes']) await setDoc(doc(db, name, 'old'), { createdBy: 'anna' });
    });

    for (const path of ['users/anna', 'bookmarks/anna']) {
      await assertSucceeds(getDoc(doc(anna(), path)));
      await assertSucceeds(updateDoc(doc(anna(), path), { changed: true }));
      await assertFails(getDoc(doc(boris(), path)));
      await assertFails(getDoc(doc(anonymous(), path)));
    }
    for (const name of ['units', 'notes']) await assertSucceeds(getDoc(doc(anonymous(), name, 'old')));
    // По списку спейсов можно было бы узнать ID всех заметок
    for (const name of ['spaces', 'units', 'notes']) {
      await assertFails(getDocs(collection(anonymous(), name)));
      await assertFails(getDocs(collection(anna(), name)));
    }
    await assertSucceeds(getDoc(doc(boris(), 'spaces/old')));
    await assertFails(getDoc(doc(anonymous(), 'spaces/old')));
    for (const name of ['spaces', 'units', 'notes']) {
      await assertSucceeds(updateDoc(doc(anna(), name, 'old'), { changed: true }));
      await assertFails(updateDoc(doc(boris(), name, 'old'), { changed: true }));
    }
  });

  test('неизвестная коллекция закрыта', async () => {
    await assertFails(getDoc(doc(anna(), 'other/x')));
    await assertFails(setDoc(doc(anna(), 'users/anna/other/x'), { a: 1 }));
  });
});

import { doc, getDoc, getDocs, collection, setDoc, Timestamp } from 'firebase/firestore';
import { describe, expect, test } from 'vitest';
import {
  compareOrder,
  ContentTooLargeError,
  createLink,
  createLinkGroup,
  createNote,
  createNoteImage,
  createPreferences,
  createSpace,
  createVault,
  deleteLinkGroup,
  deleteNote,
  deleteSpace,
  getNoteBody,
  getNoteImage,
  getPublishedImage,
  getPublishedNote,
  MAX_BINARY_SIZE,
  moveNote,
  orderAt,
  publishNote,
  saveNoteBody,
  unpublishNote,
  updateLink,
  updatePreferences,
  updateVaultKeys,
  VaultExistsError,
  watchLinkGroups,
  watchLinks,
  watchNotes,
  watchPreferences,
  watchVault,
  type ContentNode,
  type Note,
  type Preferences,
  type UserStore,
  type Vault,
} from '../src';
import { setupFirestore } from './environment';

// Все операции идут через правила, от имени обычного пользователя
const { anonymous, user, seed } = await setupFirestore('demo-data');

/** Первое значение подписки. */
function first<T>(
  watch: (store: UserStore, onData: (data: T) => void, onError: (error: Error) => void) => () => void,
  store: UserStore,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = watch(
      store,
      (data) => {
        resolve(data);
        queueMicrotask(() => stop());
      },
      reject,
    );
  });
}

const text = (value: string): ContentNode => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }],
});

const addNote = (store: UserStore, spaceId: string, title: string, parentId: string | null = null) =>
  createNote(store, { spaceId, parentId, title, order: 'a0' }, text(title), 1);

const noteMap = async (store: UserStore) =>
  new Map((await first<Note[]>(watchNotes, store)).map((note) => [note.title, note]));

const image = { mimeType: 'image/webp', data: new Uint8Array([1, 2, 3]), width: 4, height: 3 } as const;

describe('ссылки', () => {
  test('перенос между группами меняет только группу и порядок', async () => {
    const store = user('anna');
    const from = await createLinkGroup(store, { name: 'Откуда', order: 'a0' });
    const to = await createLinkGroup(store, { name: 'Куда', order: 'a1' });
    const values = { title: 'Почта', url: 'https://example.com', iconUrl: null };
    const linkId = await createLink(store, { ...values, groupId: from, order: 'a0' });

    await updateLink(store, linkId, { groupId: to, order: 'a5' });

    const [link] = await first(watchLinks, store);
    expect(link).toMatchObject({ ...values, id: linkId, groupId: to, order: 'a5' });
    expect(link!.createdAt).toBeInstanceOf(Date);
    expect(link!.updatedAt >= link!.createdAt).toBe(true);
  });

  test('списки приходят в порядке order, одинаковом в базе и в браузере', async () => {
    const store = user('anna');
    const groups: { id: string; order: string }[] = [];
    for (const index of [0, 0, 1, 3, 2]) {
      const order = orderAt(groups, index);
      groups.splice(index, 0, { id: await createLinkGroup(store, { name: 'Группа', order }), order });
    }

    const stored = await first(watchLinkGroups, store);
    expect(stored.map((group) => group.id)).toEqual(groups.map((group) => group.id));
    expect(stored.toSorted(compareOrder)).toEqual(stored);
  });

  test('удаление группы удаляет её ссылки и не трогает чужие', async () => {
    const store = user('anna');
    const link = { title: 'Почта', url: 'https://example.com', iconUrl: null, order: 'a0' };
    const deleted = await createLinkGroup(store, { name: 'Удалить', order: 'a0' });
    const kept = await createLinkGroup(store, { name: 'Оставить', order: 'a1' });
    await createLink(store, { ...link, groupId: deleted });
    await createLink(store, { ...link, groupId: deleted });
    await createLink(store, { ...link, groupId: kept });

    await deleteLinkGroup(store, deleted);

    expect((await first(watchLinkGroups, store)).map((group) => group.id)).toEqual([kept]);
    expect((await first(watchLinks, store)).map((item) => item.groupId)).toEqual([kept]);
  });
});

describe('заметки', () => {
  test('содержимое сохраняется и читается без изменений', async () => {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Первая');
    expect((await getNoteBody(store, noteId))?.content).toEqual(text('Первая'));

    await saveNoteBody(store, noteId, text('Новый текст 🙂'), 2);
    expect(await getNoteBody(store, noteId)).toMatchObject({ content: text('Новый текст 🙂'), schemaVersion: 2 });
  });

  test('перенос в другой спейс забирает вложенные заметки', async () => {
    const store = user('anna');
    const parent = await addNote(store, 's1', 'Родитель');
    const child = await addNote(store, 's1', 'Ребёнок', parent);
    await addNote(store, 's1', 'Внук', child);
    await addNote(store, 's1', 'Сосед');
    const body = await getNoteBody(store, parent);

    await moveNote(store, parent, { spaceId: 's2', parentId: null, order: 'a7' });

    const notes = await noteMap(store);
    expect(notes.get('Родитель')).toMatchObject({ id: parent, spaceId: 's2', order: 'a7' });
    expect(notes.get('Ребёнок')).toMatchObject({ spaceId: 's2', parentId: parent });
    expect(notes.get('Внук')).toMatchObject({ spaceId: 's2', parentId: child });
    expect(notes.get('Сосед')).toMatchObject({ spaceId: 's1' });
    expect(await getNoteBody(store, parent)).toEqual(body);
  });

  test('заметку нельзя вложить в саму себя и в свою вложенную', async () => {
    const store = user('anna');
    const parent = await addNote(store, 's1', 'Родитель');
    const child = await addNote(store, 's1', 'Ребёнок', parent);

    for (const parentId of [parent, child]) {
      await expect(moveNote(store, parent, { spaceId: 's1', parentId, order: 'a0' })).rejects.toThrow('в саму себя');
    }
  });

  test('при удалении вложенные поднимаются на уровень выше, картинки удаляются', async () => {
    const store = user('anna');
    const parent = await addNote(store, 's1', 'Родитель');
    const middle = await addNote(store, 's1', 'Средняя', parent);
    await addNote(store, 's1', 'Внук', middle);
    const imageId = await createNoteImage(store, { ...image, noteId: middle });

    await deleteNote(store, middle);

    const notes = await noteMap(store);
    expect([...notes.keys()].toSorted()).toEqual(['Внук', 'Родитель']);
    expect(notes.get('Внук')).toMatchObject({ parentId: parent });
    expect(await getNoteBody(store, middle)).toBeNull();
    expect(await getNoteImage(store, imageId)).toBeNull();
  });

  test('удаление спейса удаляет его заметки и их публикации', async () => {
    const store = user('anna');
    const spaceId = await createSpace(store, { name: 'Спейс', order: 'a0' });
    const noteId = await addNote(store, spaceId, 'Внутри');
    await addNote(store, 'другой', 'Снаружи');
    await publishNote(store, noteId);

    await deleteSpace(store, spaceId);

    expect([...(await noteMap(store)).keys()]).toEqual(['Снаружи']);
    expect(await getNoteBody(store, noteId)).toBeNull();
    expect(await getPublishedNote(anonymous(), noteId)).toBeNull();
  });

  test('картинка читается теми же байтами, слишком большая отклоняется', async () => {
    const store = user('anna');
    const data = crypto.getRandomValues(new Uint8Array(60_000));
    const imageId = await createNoteImage(store, { ...image, data, noteId: 'n1' });
    expect((await getNoteImage(store, imageId))?.data).toEqual(data);

    const largest = { ...image, data: new Uint8Array(MAX_BINARY_SIZE), noteId: 'n1' };
    await expect(createNoteImage(store, largest)).resolves.toBeTruthy();
    const tooLarge = { ...image, data: new Uint8Array(MAX_BINARY_SIZE + 1), noteId: 'n1' };
    await expect(createNoteImage(store, tooLarge)).rejects.toThrow(ContentTooLargeError);
  });
});

describe('публикация', () => {
  async function setup() {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Справка');
    const used = await createNoteImage(store, { ...image, noteId });
    const unused = await createNoteImage(store, { ...image, noteId });
    const secret = { type: 'secretBlock', attrs: { title: 'Почта', ciphertext: 'шифр' } };
    const content = (...imageIds: string[]) => ({
      type: 'doc',
      content: [secret, ...imageIds.map((imageId) => ({ type: 'image', attrs: { imageId } }))],
    });
    await saveNoteBody(store, noteId, content(used), 1);
    return { store, noteId, used, unused, content };
  }

  test('копия открыта гостю, без секретов и неиспользуемых картинок', async () => {
    const { store, noteId, used, unused } = await setup();
    await publishNote(store, noteId);

    const copy = await getPublishedNote(anonymous(), noteId);
    expect(copy).toMatchObject({ title: 'Справка', ownerId: 'anna', schemaVersion: 1 });
    expect(JSON.stringify(copy)).not.toMatch(/secretBlock|Почта|шифр/);
    expect(await getPublishedImage(anonymous(), noteId, used)).toMatchObject({ data: image.data });
    expect(await getPublishedImage(anonymous(), noteId, unused)).toBeNull();
    expect((await noteMap(store)).get('Справка')?.publishedAt).toBeInstanceOf(Date);
    // В личной заметке секрет остаётся
    expect(JSON.stringify(await getNoteBody(store, noteId))).toContain('шифр');
  });

  test('повторная публикация обновляет текст и набор картинок', async () => {
    const { store, noteId, used, unused, content } = await setup();
    await publishNote(store, noteId);
    const createdAt = (await getPublishedNote(anonymous(), noteId))!.createdAt;

    await saveNoteBody(store, noteId, content(unused), 1);
    await publishNote(store, noteId);

    expect((await getPublishedNote(anonymous(), noteId))!.createdAt).toEqual(createdAt);
    expect(await getPublishedImage(anonymous(), noteId, used)).toBeNull();
    expect(await getPublishedImage(anonymous(), noteId, unused)).not.toBeNull();
  });

  test('снятие с публикации и удаление заметки убирают копию с картинками', async () => {
    const { store, noteId, used } = await setup();

    for (const remove of [unpublishNote, deleteNote]) {
      await publishNote(store, noteId);
      await remove(store, noteId);
      expect(await getPublishedNote(anonymous(), noteId)).toBeNull();
      await seed(async (db) => {
        expect((await getDocs(collection(db, `publishedNotes/${noteId}/images`))).size).toBe(0);
      });
      if (remove === unpublishNote) expect((await noteMap(store)).get('Справка')?.publishedAt).toBeNull();
    }
    expect(await getNoteImage(store, used)).toBeNull();
  });
});

describe('настройки', () => {
  test('сначала null, затем сохранённые значения', async () => {
    const store = user('anna');
    expect(await first(watchPreferences, store)).toBeNull();

    const values = { theme: 'mint', mode: 'dark', language: 'ru', background: null, lastSpaceId: null };
    await createPreferences(store, values);
    await updatePreferences(store, { theme: 'wine' });
    expect(await first<Preferences | null>(watchPreferences, store)).toMatchObject({ ...values, theme: 'wine' });
  });
});

describe('хранилище ключей', () => {
  const key = (fill: number) => ({
    kdf: 'PBKDF2-SHA-256' as const,
    iterations: 600_000,
    salt: new Uint8Array(16).fill(fill),
    iv: new Uint8Array(12).fill(fill),
    key: new Uint8Array(48).fill(fill),
  });
  const vault = { version: 1 as const, keyId: 'k1', password: key(1), recovery: key(2) };

  test('второе хранилище не заменяет первое', async () => {
    const store = user('anna');
    await createVault(store, vault);
    await expect(createVault(store, { ...vault, keyId: 'k2' })).rejects.toThrow(VaultExistsError);
    expect(await first<Vault | null>(watchVault, store)).toMatchObject(vault);
  });

  test('смена пароля меняет только его обёртку', async () => {
    const store = user('anna');
    await createVault(store, vault);
    await updateVaultKeys(store, { password: key(3) });
    expect(await first<Vault | null>(watchVault, store)).toMatchObject({ ...vault, password: key(3) });
  });
});

test('новые операции не меняют старые коллекции', async () => {
  const store = user('anna');
  const legacy = ['users/anna', 'bookmarks/anna', 'spaces/s1', 'units/u1', 'notes/u1'];
  const value = { createdBy: 'anna', createdAt: Timestamp.fromMillis(1) };
  await seed(async (db) => {
    for (const path of legacy) await setDoc(doc(db, path), value);
  });

  const spaceId = await createSpace(store, { name: 'Спейс', order: 'a0' });
  const noteId = await addNote(store, spaceId, 'Заметка');
  await publishNote(store, noteId);
  await deleteSpace(store, spaceId);

  await seed(async (db) => {
    for (const path of legacy) expect((await getDoc(doc(db, path))).data()).toEqual(value);
  });
});

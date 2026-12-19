import { doc, getDoc, getDocs, collection, setDoc, Timestamp } from 'firebase/firestore';
import { describe, expect, test, vi } from 'vitest';
import {
  compareOrder,
  ContentTooLargeError,
  createLink,
  createLinkGroup,
  createNote,
  createNoteCopy,
  createNoteImage,
  createProfile,
  createSpace,
  createVault,
  deleteLink,
  deleteLinkGroup,
  deleteNote,
  deleteSpace,
  deleteUnusedImages,
  getNoteBody,
  getNoteImage,
  getNoteImages,
  getPublishedImage,
  getPublishedNote,
  MAX_BINARY_SIZE,
  newId,
  orderAt,
  publishNote,
  restoreLink,
  renameNote,
  saveNote,
  unpublishNote,
  updateLink,
  updateNote,
  updatePreferences,
  updateVaultKeys,
  VaultExistsError,
  watchLinkGroups,
  watchLinks,
  watchNoteBody,
  watchNotes,
  watchPreferences,
  watchSpaces,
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

/** Создаёт документ и возвращает его ID. */
async function add<T>(create: (store: UserStore, id: string, values: T) => Promise<void>, store: UserStore, values: T) {
  const id = newId(store);
  await create(store, id, values);
  return id;
}

const addNote = (store: UserStore, spaceId: string, title: string) =>
  add((_, id, values) => createNote(store, id, values, text(title), 1), store, { spaceId, title, order: 'a0' });

async function saveContent(store: UserStore, noteId: string, content: ContentNode, schemaVersion = 1) {
  const { version } = (await getNoteBody(store, noteId))!;
  expect(await saveNote(store, noteId, { content, schemaVersion }, version)).toEqual({ status: 'saved' });
}

/** Другой клиент: первое значение подписки берётся из кэша, а транзакции в него не пишут. */
const noteMap = async ({ uid }: UserStore) =>
  new Map((await first<Note[]>(watchNotes, user(uid))).map((note) => [note.title, note]));

const image = { mimeType: 'image/webp', data: new Uint8Array([1, 2, 3]), width: 4, height: 3 } as const;

describe('ссылки', () => {
  test('перенос между группами меняет только группу и порядок', async () => {
    const store = user('anna');
    const from = await add(createLinkGroup, store, { name: 'Откуда', order: 'a0' });
    const to = await add(createLinkGroup, store, { name: 'Куда', order: 'a1' });
    const values = { title: 'Почта', url: 'https://example.com', iconUrl: null };
    const linkId = await add(createLink, store, { ...values, groupId: from, order: 'a0' });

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
      groups.splice(index, 0, { id: await add(createLinkGroup, store, { name: 'Группа', order }), order });
    }

    const stored = await first(watchLinkGroups, store);
    expect(stored.map((group) => group.id)).toEqual(groups.map((group) => group.id));
    expect(stored.toSorted(compareOrder)).toEqual(stored);
  });

  test('удаление группы удаляет её ссылки и не трогает чужие', async () => {
    const store = user('anna');
    const link = { title: 'Почта', url: 'https://example.com', iconUrl: null, order: 'a0' };
    const deleted = await add(createLinkGroup, store, { name: 'Удалить', order: 'a0' });
    const kept = await add(createLinkGroup, store, { name: 'Оставить', order: 'a1' });
    const deletedLinks = [
      await add(createLink, store, { ...link, groupId: deleted }),
      await add(createLink, store, { ...link, groupId: deleted }),
    ];
    await add(createLink, store, { ...link, groupId: kept });

    await deleteLinkGroup(store, deleted, deletedLinks);

    expect((await first(watchLinkGroups, store)).map((group) => group.id)).toEqual([kept]);
    expect((await first(watchLinks, store)).map((item) => item.groupId)).toEqual([kept]);
  });

  test('отмена удаления возвращает ссылку с прежними ID, местом и временем создания', async () => {
    const store = user('anna');
    const values = { title: 'Почта', url: 'https://example.com', iconUrl: null, groupId: 'g1', order: 'a3' };
    const linkId = await add(createLink, store, values);
    const [link] = await first(watchLinks, store);

    await deleteLink(store, linkId);
    expect(await first(watchLinks, store)).toEqual([]);
    await restoreLink(store, link!);

    const [restored] = await first(watchLinks, store);
    expect(restored).toEqual({ ...link, updatedAt: expect.any(Date) });
  });
});

describe('заметки', () => {
  test('содержимое сохраняется и читается без изменений', async () => {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Первая');
    expect((await getNoteBody(store, noteId))?.content).toEqual(text('Первая'));

    await saveContent(store, noteId, text('Новый текст 🙂'), 2);
    expect(await getNoteBody(store, noteId)).toMatchObject({ content: text('Новый текст 🙂'), schemaVersion: 2 });
  });

  test('правка поверх чужой версии не записывается, приходит чужая версия', async () => {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Первая');
    const { version } = (await getNoteBody(store, noteId))!;

    const other = user('anna');
    expect(
      await saveNote(other, noteId, { title: 'Чужая', content: text('чужой'), schemaVersion: 1 }, version),
    ).toEqual({ status: 'saved' });
    const result = await saveNote(store, noteId, { content: text('мой'), schemaVersion: 1 }, version);
    expect(result).toMatchObject({ status: 'changed', title: 'Чужая', current: { content: text('чужой') } });

    const next = result.status === 'changed' ? result.current.version : null;
    expect(next! > version!).toBe(true);
    expect(await saveNote(store, noteId, { title: 'Моя', schemaVersion: 9 }, next)).toEqual({ status: 'saved' });
    // Правка одного названия не трогает содержимое и версию схемы
    expect(await getNoteBody(store, noteId)).toMatchObject({ content: text('чужой'), schemaVersion: 1 });
    expect([...(await noteMap(store)).keys()]).toEqual(['Моя']);
  });

  test('переименование из списка тоже меняет версию', async () => {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Первая');
    const { version } = (await getNoteBody(store, noteId))!;
    await renameNote(store, noteId, 'Вторая');
    expect(await saveNote(store, noteId, { title: 'Моя', schemaVersion: 1 }, version)).toMatchObject({
      status: 'changed',
      title: 'Вторая',
    });
  });

  test('правка удалённой заметки сообщает об этом и ничего не создаёт', async () => {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Первая');
    const { version } = (await getNoteBody(store, noteId))!;
    await deleteNote(store, noteId);
    const edits = { content: text('мой'), schemaVersion: 1 };
    expect(await saveNote(store, noteId, edits, version)).toEqual({ status: 'missing' });
    expect(await getNoteBody(store, noteId)).toBeNull();
  });

  test('подписка на содержимое отдаёт версии сервера', async () => {
    const store = user('anna');
    const id = newId(store);
    const versions: (string | null | undefined)[] = [];
    const stop = watchNoteBody(store, id, (body) => versions.push(body?.version), vi.fn());
    await createNote(store, id, { spaceId: 's1', title: '', order: 'a0' }, text('а'), 1);
    const { version } = (await getNoteBody(store, id))!;
    await expect.poll(() => versions.at(-1)).toBe(version);

    await saveContent(user('anna'), id, text('б'));
    const next = (await getNoteBody(user('anna'), id))!.version;
    await expect.poll(() => versions.at(-1)).toBe(next);
    stop();
  });

  test('копия заметки получает свои картинки и переживает удаление исходной', async () => {
    const store = user('anna');
    const source = await addNote(store, 's1', 'Исходная');
    const imageId = await add(createNoteImage, store, { ...image, noteId: source });
    const picture = { type: 'image', attrs: { imageId, alt: 'Схема' } };
    const content = { type: 'doc', content: [{ type: 'callout', content: [picture] }, picture] };
    const copy = newId(store);
    await createNoteCopy(store, copy, { spaceId: 's1', title: 'Копия', order: 'a1' }, content, 1);
    await deleteNote(store, source);

    const [copied, ...rest] = await getNoteImages(store, copy);
    expect(rest).toEqual([]);
    expect(copied).toMatchObject({ noteId: copy, data: image.data, width: 4 });
    const replaced = { type: 'image', attrs: { imageId: copied!.id, alt: 'Схема' } };
    expect((await getNoteBody(store, copy))!.content).toEqual({
      type: 'doc',
      content: [{ type: 'callout', content: [replaced] }, replaced],
    });
  });

  test('перенос в другой спейс меняет только спейс и порядок', async () => {
    const store = user('anna');
    const moved = await addNote(store, 's1', 'Переехала');
    await addNote(store, 's1', 'Осталась');
    const body = await getNoteBody(store, moved);

    await updateNote(store, moved, { spaceId: 's2', order: 'a7' });

    const notes = await noteMap(store);
    expect(notes.get('Переехала')).toMatchObject({ id: moved, spaceId: 's2', parentId: null, order: 'a7' });
    expect(notes.get('Осталась')).toMatchObject({ spaceId: 's1', order: 'a0' });
    expect(await getNoteBody(store, moved)).toEqual(body);
  });

  test('при удалении удаляются содержимое и картинки, соседние заметки остаются', async () => {
    const store = user('anna');
    const deleted = await addNote(store, 's1', 'Удалить');
    await addNote(store, 's1', 'Оставить');
    const imageId = await add(createNoteImage, store, { ...image, noteId: deleted });

    await deleteNote(store, deleted);

    expect([...(await noteMap(store)).keys()]).toEqual(['Оставить']);
    expect(await getNoteBody(store, deleted)).toBeNull();
    expect(await getNoteImage(store, imageId)).toBeNull();
  });

  test('удаление спейса удаляет его заметки и их публикации', async () => {
    const store = user('anna');
    const spaceId = await add(createSpace, store, { name: 'Спейс', order: 'a0' });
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
    const imageId = await add(createNoteImage, store, { ...image, data, noteId: 'n1' });
    expect((await getNoteImage(store, imageId))?.data).toEqual(data);

    const largest = { ...image, data: new Uint8Array(MAX_BINARY_SIZE), noteId: 'n1' };
    await expect(add(createNoteImage, store, largest)).resolves.toBeTruthy();
    const tooLarge = { ...image, data: new Uint8Array(MAX_BINARY_SIZE + 1), noteId: 'n1' };
    await expect(add(createNoteImage, store, tooLarge)).rejects.toThrow(ContentTooLargeError);
  });

  test('неиспользуемая картинка удаляется через 7 дней, используемая остаётся', async () => {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Заметка');
    const used = await add(createNoteImage, store, { ...image, noteId });
    const unused = await add(createNoteImage, store, { ...image, noteId });
    const content = { type: 'doc', content: [{ type: 'image', attrs: { imageId: used } }] };
    await saveContent(store, noteId, content, 1);
    await add(createNoteImage, store, { ...image, noteId: 'другая' });

    const images = await getNoteImages(store, noteId);
    const ids = async () => (await getNoteImages(store, noteId)).map(({ id }) => id).toSorted();
    expect(await ids()).toEqual([used, unused].toSorted());
    const day = 24 * 60 * 60 * 1000;
    await deleteUnusedImages(store, noteId, images, Date.now() + 6.9 * day);
    expect(await ids()).toHaveLength(2);
    await deleteUnusedImages(store, noteId, images, Date.now() + 7.1 * day);
    expect(await ids()).toEqual([used]);
  });
});

describe('публикация', () => {
  async function setup() {
    const store = user('anna');
    const noteId = await addNote(store, 's1', 'Справка');
    const used = await add(createNoteImage, store, { ...image, noteId });
    const unused = await add(createNoteImage, store, { ...image, noteId });
    const secret = { type: 'secretBlock', attrs: { title: 'Почта', ciphertext: 'шифр' } };
    const content = (...imageIds: string[]) => ({
      type: 'doc',
      content: [secret, ...imageIds.map((imageId) => ({ type: 'image', attrs: { imageId } }))],
    });
    await saveContent(store, noteId, content(used), 1);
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

    await saveContent(store, noteId, content(unused), 1);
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

describe('первый вход', () => {
  const values = { theme: 'mint', mode: 'dark', language: 'ru', background: null };
  const starterSet = {
    groupName: 'Главная',
    links: {
      google: { title: 'Google', url: 'https://www.google.com' },
      gmail: { title: 'Gmail', url: 'https://mail.google.com' },
    },
    spaceName: 'Личное',
  };

  test('сначала настроек нет, затем они появляются вместе со стартовым набором', async () => {
    const store = user('anna');
    expect(await first(watchPreferences, store)).toBeNull();

    await createProfile(store, values, starterSet);

    const [group] = await first(watchLinkGroups, store);
    const [space] = await first(watchSpaces, store);
    expect(await first(watchPreferences, store)).toMatchObject({ ...values, lastSpaceId: space!.id });
    expect(group).toMatchObject({ name: 'Главная' });
    expect(space).toMatchObject({ name: 'Личное' });
    expect(await first(watchLinks, store)).toMatchObject([
      { id: 'google', groupId: group!.id, title: 'Google', iconUrl: null },
      { id: 'gmail', groupId: group!.id, title: 'Gmail', iconUrl: null },
    ]);
  });

  test('одновременный вход с двух устройств создаёт один набор и не завершается ошибкой', async () => {
    const [phone, laptop] = [user('anna'), user('anna')];
    await Promise.all([
      createProfile(phone, values, starterSet),
      createProfile(laptop, { ...values, theme: 'wine' }, { ...starterSet, groupName: 'Home' }),
    ]);

    expect(await first(watchLinkGroups, phone)).toHaveLength(1);
    expect(await first(watchLinks, phone)).toHaveLength(2);
    expect(await first(watchSpaces, phone)).toHaveLength(1);
  });

  test('удалённый набор не возвращается, настройки остаются', async () => {
    const store = user('anna');
    await createProfile(store, values, starterSet);
    await updatePreferences(store, { theme: 'wine' });
    await deleteLinkGroup(store, 'home', ['google', 'gmail']);

    await createProfile(store, values, starterSet);

    expect(await first(watchLinkGroups, store)).toEqual([]);
    expect(await first(watchLinks, store)).toEqual([]);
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

  const spaceId = await add(createSpace, store, { name: 'Спейс', order: 'a0' });
  const noteId = await addNote(store, spaceId, 'Заметка');
  await publishNote(store, noteId);
  await deleteSpace(store, spaceId);

  await seed(async (db) => {
    for (const path of legacy) expect((await getDoc(doc(db, path))).data()).toEqual(value);
  });
});

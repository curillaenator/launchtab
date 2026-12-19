import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { beforeEach, expect, test } from 'vitest';
import {
  AlreadyMigratedError,
  getNoteBody,
  getNoteImages,
  importNote,
  importProfile,
  readLegacyBody,
  readLegacyProfile,
  updateNote,
  type ImportedNote,
  type ImportedProfile,
  type UserStore,
} from '../src';
import { setupFirestore } from './environment';

// Все операции идут через правила, от имени обычного пользователя
const { user, seed } = await setupFirestore('demo-legacy');
const anna = () => user('anna');

const LEGACY: Record<string, object> = {
  'users/anna': {
    settings: { themeName: 'mint', darkMode: true },
    spaces: ['work', 'launch-documents', 'gone', 'foreign'],
    lastViewedSpace: 'work',
  },
  'bookmarks/anna': {
    bookmarks: [
      { name: 'Home', pages: [{ id: 'a', name: 'GitHub', link: 'github.com', iconURL: 'https://a/b.svg' }] },
      { name: 'Пустая', pages: [] },
    ],
  },
  'spaces/work': { name: 'Работа', createdBy: 'anna', createdAt: 1_700_000_000_000, hierarchy: { a: '2', b: 1, x: 3 } },
  'spaces/launch-documents': { name: 'Справка', createdBy: 'system', hierarchy: { help: 0 } },
  'spaces/foreign': { name: 'Чужой', createdBy: 'boris', hierarchy: { theirs: 0 } },
  'units/a': { name: 'Вторая', createdBy: 'anna', createdAt: 1_700_000_000_000, locked: true },
  // Вложенная заметка записана только в родительской
  'units/b': { name: 'Первая', createdBy: 'anna', createdAt: 1_700_000_000_000, hierarchy: { child: 0, b: 1 } },
  'units/child': { name: 'Вложенная', createdBy: 'anna', createdAt: 1_700_000_000_000 },
  'units/help': { name: 'Помощь', createdBy: 'anna' },
  'units/theirs': { name: 'Чужая', createdBy: 'boris' },
  'notes/a': { tiptap: 'сжатый текст', createdBy: 'anna' },
};

beforeEach(() => seed((db) => Promise.all(Object.entries(LEGACY).map(([path, data]) => setDoc(doc(db, path), data)))));

const note: ImportedNote = {
  id: 'a',
  values: { spaceId: 'work', title: 'Вторая', order: 'a0', isLocked: true },
  content: { type: 'doc', content: [{ type: 'paragraph' }] },
  schemaVersion: 1,
  images: [{ id: 'a-001', image: { mimeType: 'image/png', data: new Uint8Array([1, 2]), width: 1, height: 2 } }],
  createdAt: new Date(1_700_000_000_000),
};
const profile: ImportedProfile = {
  preferences: { theme: 'mint', mode: 'dark', language: 'ru', background: null, lastSpaceId: 'work' },
  groups: [
    {
      name: 'Home',
      links: [
        { title: 'Б', url: 'https://b', iconUrl: null },
        { title: 'А', url: 'https://a', iconUrl: null },
      ],
    },
    { name: 'Пустая', links: [] },
  ],
  spaces: [{ id: 'work', name: 'Работа', createdAt: new Date(1_700_000_000_000) }],
};

const readAll = async ({ db, uid }: UserStore, name: string) =>
  (await getDocs(collection(db, 'users', uid, name))).docs
    .map((item): Record<string, unknown> => ({ id: item.id, ...item.data() }))
    .sort((a, b) => (String(a.order) < String(b.order) ? -1 : 1));

test('старый профиль читается с вложенными и общими заметками, но без чужих', async () => {
  const legacy = await readLegacyProfile(anna());

  expect(legacy).toMatchObject({ settings: { themeName: 'mint', darkMode: true }, lastSpaceId: 'work' });
  expect(legacy!.groups).toEqual([
    { name: 'Home', links: [{ title: 'GitHub', address: 'github.com', iconUrl: 'https://a/b.svg' }] },
    { name: 'Пустая', links: [] },
  ]);
  const spaces = legacy!.spaces.map(({ id, isShared, notes }) => [id, isShared, notes.map(({ title }) => title)]);
  expect(spaces).toEqual([
    ['work', false, ['Первая', 'Вложенная', 'Вторая']],
    ['launch-documents', true, ['Помощь']],
  ]);
  expect(legacy!.spaces[0]!.notes[2]).toMatchObject({ isLocked: true, createdAt: new Date(1_700_000_000_000) });
  expect(await readLegacyBody(anna(), 'a')).toBe('сжатый текст');
  expect(await readLegacyBody(anna(), 'b')).toBeNull();
});

test('у нового человека старого профиля нет, у чужого спейса без своих заметок тоже', async () => {
  expect(await readLegacyProfile(user('new'))).toBeNull();
  await seed((db) => setDoc(doc(db, 'users/vera'), { spaces: ['launch-documents'] }));
  expect(await readLegacyProfile(user('vera'))).toEqual({ settings: {}, groups: [], spaces: [], lastSpaceId: null });
});

test('заметка переносится с картинкой и датой, повтор ничего не меняет', async () => {
  await importNote(anna(), note);
  await updateNote(anna(), 'a', { isLocked: false });
  await importNote(anna(), note);

  const [saved] = await readAll(anna(), 'notes');
  expect(saved).toMatchObject({ id: 'a', title: 'Вторая', parentId: null, publishedAt: null, isLocked: false });
  const body = await getNoteBody(anna(), 'a');
  expect(body).toMatchObject({ content: note.content, schemaVersion: 1, createdAt: note.createdAt });
  expect(await getNoteImages(anna(), 'a')).toMatchObject([{ id: 'a-001', width: 1, height: 2 }]);
});

test('дата из будущего заменяется временем сервера', async () => {
  await importNote(anna(), { ...note, createdAt: new Date(Date.now() + 86_400_000) });
  expect((await getNoteBody(anna(), 'a'))!.createdAt.getTime()).toBeLessThanOrEqual(Date.now() + 5_000);
});

test('профиль появляется целиком и в прежнем порядке, после него перенос закрыт', async () => {
  await importProfile(anna(), profile);
  await importProfile(anna(), { ...profile, groups: [{ name: 'Лишняя', links: [] }] });

  expect((await readAll(anna(), 'linkGroups')).map(({ name }) => name)).toEqual(['Home', 'Пустая']);
  expect((await readAll(anna(), 'links')).map(({ title }) => title)).toEqual(['Б', 'А']);
  expect(await readAll(anna(), 'spaces')).toMatchObject([{ id: 'work', name: 'Работа' }]);
  await expect(importNote(anna(), note)).rejects.toThrow(AlreadyMigratedError);
  expect(await readAll(anna(), 'notes')).toEqual([]);
});

test('два устройства одновременно дают один набор документов', async () => {
  const run = async (store: UserStore) => {
    await importNote(store, note).catch((error: unknown) => {
      if (!(error instanceof AlreadyMigratedError)) throw error;
    });
    await importProfile(store, profile);
  };
  await Promise.all([run(anna()), run(anna())]);

  const counts = ['notes', 'noteBodies', 'noteImages', 'linkGroups', 'links', 'spaces', 'preferences'];
  expect(await Promise.all(counts.map(async (name) => (await readAll(anna(), name)).length))).toEqual([
    1, 1, 1, 2, 2, 1, 1,
  ]);
});

test('старые документы не меняются', async () => {
  await importNote(anna(), note);
  await importProfile(anna(), profile);
  for (const path of ['users/anna', 'bookmarks/anna', 'spaces/work', 'units/a', 'notes/a']) {
    expect((await getDoc(doc(anna().db, path))).data()).toEqual(LEGACY[path]);
  }
});

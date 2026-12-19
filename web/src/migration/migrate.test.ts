import { importNote, importProfile, publishNote, readLegacyBody, type LegacyProfile } from '@launchtab/firebase';
import { compressToBase64 } from 'lz-string';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Preferences } from '@/preferences/store';
import { migrate } from './migrate';

vi.mock('@launchtab/firebase', async (original) => ({
  ...(await original<object>()),
  importNote: vi.fn(),
  importProfile: vi.fn(),
  publishNote: vi.fn(),
  readLegacyBody: vi.fn(),
}));

const { AlreadyMigratedError } = await import('@launchtab/firebase');
const store = { db: {}, uid: 'anna' } as never;
const current: Preferences = { theme: 'classic', mode: 'system', language: 'ru', background: null };
const starter = {
  groups: [{ name: 'Главная', links: [] }],
  spaces: [{ id: 'personal', name: 'Личное', createdAt: null }],
};
const note = (id: string) => ({ id, title: `Заметка ${id}`, isLocked: false, createdAt: null });
const space = (id: string, notes: string[], isShared = false) => ({
  id,
  name: id,
  createdAt: null,
  isShared,
  notes: notes.map(note),
});
const empty: LegacyProfile = { settings: {}, groups: [], spaces: [], lastSpaceId: null };
const body = (text: string) =>
  compressToBase64(
    JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }),
  );

const run = (legacy: Partial<LegacyProfile>, onProgress = vi.fn(), signal = new AbortController().signal) =>
  migrate(store, { ...empty, ...legacy }, { current, starter, signal, onProgress });
const imported = () => vi.mocked(importProfile).mock.calls[0]![1];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(readLegacyBody).mockImplementation(async (_, id) => body(id));
});

test('заметки переносятся по порядку, профиль последним', async () => {
  const onProgress = vi.fn();
  const problems = await run({ spaces: [space('work', ['a', 'b']), space('help', ['c'], true)] }, onProgress);

  expect(problems).toEqual([]);
  const notes = vi.mocked(importNote).mock.calls.map(([, item]) => item);
  expect(notes.map(({ id, values }) => [id, values.spaceId])).toEqual([
    ['a', 'work'],
    ['b', 'work'],
    ['c', 'help'],
  ]);
  expect(notes[0]!.values.order < notes[1]!.values.order).toBe(true);
  expect(publishNote).toHaveBeenCalledExactlyOnceWith(store, 'c');
  expect(onProgress.mock.calls).toEqual([
    [0, 3],
    [1, 3],
    [2, 3],
    [3, 3],
  ]);
  expect(vi.mocked(importProfile).mock.invocationCallOrder[0]).toBeGreaterThan(
    vi.mocked(publishNote).mock.invocationCallOrder[0]!,
  );
});

test('настройки переводятся в новые, неизвестные заменяются текущими', async () => {
  const settings = { themeName: 'mint', darkMode: false, isDynamicWallpaper: true, dynamicWallpaper: 'clouds' };
  await run({ settings, spaces: [space('a', []), space('b', [])], lastSpaceId: 'b' });
  expect(imported().preferences).toEqual({
    theme: 'mint',
    mode: 'light',
    language: 'ru',
    background: 'clouds',
    lastSpaceId: 'b',
  });

  vi.mocked(importProfile).mockClear();
  await run({ settings: { themeName: 'old', isDynamicWallpaper: false, dynamicWallpaper: 'clouds' } });
  expect(imported().preferences).toEqual({ ...current, lastSpaceId: 'personal' });
});

test('недостающие закладки и спейсы берутся из стартового набора', async () => {
  await run({});
  expect(imported()).toMatchObject(starter);
});

test('адреса дополняются протоколом, непригодные попадают в отчёт', async () => {
  const link = (title: string, address: string, iconUrl: string | null = null) => ({ title, address, iconUrl });
  const links = [
    link('Сайт', 'github.com', 'https://icons/a.svg'),
    link('Заметка', '/notes/abc', 'http://icons/a.svg'),
    link('Код', 'javascript:alert(1)'),
  ];
  expect(await run({ groups: [{ name: 'Home', links }] })).toEqual([{ title: 'Код', isLost: true }]);
  expect(imported().groups).toEqual([
    {
      name: 'Home',
      links: [
        { title: 'Сайт', url: 'https://github.com', iconUrl: 'https://icons/a.svg' },
        { title: 'Заметка', url: '/notes/abc', iconUrl: null },
      ],
    },
  ]);
});

test('испорченная заметка не останавливает остальные', async () => {
  vi.mocked(readLegacyBody).mockImplementation(async (_, id) => (id === 'a' ? 'мусор' : id === 'b' ? null : body(id)));
  expect(await run({ spaces: [space('work', ['a', 'b', 'c'])] })).toEqual([
    { title: 'Заметка a', isLost: true },
    { title: 'Заметка b', isLost: true },
  ]);
  expect(importNote).toHaveBeenCalledOnce();
  expect(importProfile).toHaveBeenCalledOnce();
});

test('при сбое сети профиль не создаётся', async () => {
  vi.mocked(importNote).mockRejectedValueOnce(new Error('unavailable'));
  await expect(run({ spaces: [space('work', ['a'])] })).rejects.toThrow('unavailable');
  expect(importProfile).not.toHaveBeenCalled();
});

test('перенос останавливается, если закончило другое устройство или человек вышел', async () => {
  vi.mocked(importNote).mockRejectedValueOnce(new AlreadyMigratedError());
  expect(await run({ spaces: [space('work', ['a', 'b'])] })).toEqual([]);

  await expect(run({ spaces: [space('work', ['a', 'b'])] }, vi.fn(), AbortSignal.abort())).rejects.toThrow();
  expect(importProfile).not.toHaveBeenCalled();
});

test('картинки при повторе получают те же ID', async () => {
  const pixel =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const image = { type: 'image', attrs: { src: pixel } };
  vi.mocked(readLegacyBody).mockResolvedValue(
    compressToBase64(JSON.stringify({ type: 'doc', content: [image, image] })),
  );
  await run({ spaces: [space('work', ['a'])] });
  expect(vi.mocked(importNote).mock.calls[0]![1].images.map(({ id }) => id)).toEqual(['a-001', 'a-002']);
});

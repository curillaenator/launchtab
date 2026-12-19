import type { ImageFile } from '@launchtab/editor';
import type { NoteImage } from '@launchtab/firebase';
import { beforeEach, expect, test, vi } from 'vitest';
import { createNoteImages, type ImageSource } from './noteImages';

const file: ImageFile = { mimeType: 'image/png', data: new Uint8Array([1]), width: 1, height: 1 };
const stored = (id: string, noteId = 'n1') => ({ ...file, id, noteId }) as NoteImage;

const revoke = vi.fn();
beforeEach(() => {
  revoke.mockReset();
  let next = 1;
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => `blob:${next++}`, revokeObjectURL: revoke }));
});

const source = (values: Partial<ImageSource> = {}) => ({
  loadAll: vi.fn(async () => [stored('a'), stored('b')]),
  loadOne: vi.fn(async (): Promise<NoteImage | null> => null),
  save: vi.fn(() => 'new'),
  ...values,
});

test('картинки заметки приходят одним запросом', async () => {
  const from = source();
  const images = createNoteImages(from, 'n1');
  images.request('a');
  images.request('b');
  expect(images.get('a')).toEqual({ status: 'loading' });
  await vi.waitFor(() => expect(images.get('b')).toMatchObject({ status: 'ready', file }));
  expect(from.loadAll).toHaveBeenCalledOnce();
  expect(from.loadOne).not.toHaveBeenCalled();
});

test('добавленная картинка видна сразу', () => {
  const images = createNoteImages(source(), 'n1');
  const listener = vi.fn();
  images.subscribe(listener);
  expect(images.add(file)).toBe('new');
  expect(images.get('new')).toMatchObject({ status: 'ready' });
  expect(listener).toHaveBeenCalled();
});

test('недоступная картинка запрашивается снова, когда появилась сеть', async () => {
  const loadOne = vi.fn(async (): Promise<NoteImage | null> => null);
  const images = createNoteImages(source({ loadOne }), 'n1');
  const release = images.hold();
  images.request('c');
  await vi.waitFor(() => expect(images.get('c')).toEqual({ status: 'missing' }));
  loadOne.mockResolvedValue(stored('c'));
  window.dispatchEvent(new Event('online'));
  await vi.waitFor(() => expect(images.get('c')).toMatchObject({ status: 'ready' }));
  release();
});

test('картинка другой заметки копируется в эту', async () => {
  const from = source({ loadOne: vi.fn(async () => stored('x', 'n2')) });
  const images = createNoteImages(from, 'n1');
  images.request('x');
  await vi.waitFor(() => expect(images.get('x')).toEqual({ status: 'copied', imageId: 'new' }));
  expect(from.save).toHaveBeenCalledWith(expect.objectContaining(file));
});

test('после закрытия заметки адреса отзываются', async () => {
  const images = createNoteImages(source(), 'n1');
  const release = images.hold();
  images.request('a');
  await vi.waitFor(() => expect(images.get('a')).toMatchObject({ status: 'ready' }));
  release();
  // Повторный запуск эффекта в StrictMode ничего не закрывает
  const releaseAgain = images.hold();
  await new Promise((resolve) => setTimeout(resolve));
  expect(revoke).not.toHaveBeenCalled();
  releaseAgain();
  await vi.waitFor(() => expect(revoke).toHaveBeenCalledTimes(2));
});

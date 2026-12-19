import type { ContentNode, UserStore } from '@launchtab/firebase';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { clearDrafts } from '@/test/clearDrafts';
import type { fakeNoteBodies } from '@/test/fakeNoteBodies';
import { claimDrafts, putDraft, type Draft } from './drafts';
import { hashOf } from './hash';
import { editNoteContent, editNoteTitle, getNoteSession, openNote, sendAllNotes, sendNote, startNoteSync } from '.';
import { useNoteStates } from './state';

const server = vi.hoisted(() => ({}) as ReturnType<typeof fakeNoteBodies>);
vi.mock('@launchtab/firebase', async () => {
  const { fakeNoteBodies } = await import('@/test/fakeNoteBodies');
  Object.assign(server, fakeNoteBodies());
  return { watchNoteBody: server.watch, saveNote: server.save, getNoteImages: async () => [] };
});

const anna = { uid: 'anna' } as UserStore;
const text = (value: string): ContentNode => ({ type: 'doc', content: [{ type: 'text', text: value }] });
const state = () => useNoteStates.getState().a;
const stored = () => server.notes.get('a')!;
const type = (value: string) => editNoteContent('a', () => text(value), 'Альфа');
const isSaved = () => expect.poll(() => state()?.status).toBe('saved');

const setOnline = (isOnline: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
};

let stopSync = () => {};
let leave = () => {};

async function open() {
  stopSync = startNoteSync(anna);
  leave = openNote('a');
  await expect.poll(() => state()?.phase).toBe('ready');
}

beforeEach(async () => {
  await import('@launchtab/firebase');
  server.clear();
  server.put('a', 'Альфа', text('начало'));
  server.save.mockClear();
});
afterEach(async () => {
  stopSync();
  vi.useRealTimers();
  vi.restoreAllMocks();
  await clearDrafts();
});

describe('отправка', () => {
  test('через 5 секунд после последней правки, при непрерывном наборе раз в 30 секунд', async () => {
    await open();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    type('1');
    expect(state()?.status).toBe('saving');
    await vi.advanceTimersByTimeAsync(4_900);
    type('2');
    await vi.advanceTimersByTimeAsync(4_900);
    expect(server.save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(server.save).toHaveBeenCalledOnce();
    expect(stored().body.content).toEqual(text('2'));

    server.save.mockClear();
    for (let second = 0; second < 31; second += 1) {
      type(`набор ${second}`);
      await vi.advanceTimersByTimeAsync(1_000);
    }
    expect(server.save).toHaveBeenCalledOnce();
  });

  test('сразу при уходе со страницы, после отправки заметка забывается, черновик удаляется', async () => {
    await open();
    type('ушёл');
    leave();
    await expect.poll(() => stored().body.content).toEqual(text('ушёл'));
    await expect.poll(() => state()).toBeUndefined();
    expect(await sendAllNotes()).toBe(true);
  });

  test('правка, отменённая до отправки, ничего не записывает', async () => {
    await open();
    type('лишнее');
    type('начало');
    await sendNote('a');
    expect(server.save).not.toHaveBeenCalled();
    expect(state()?.status).toBe('saved');
  });

  test('правка одного названия не отправляет содержимое', async () => {
    await open();
    editNoteTitle('a', 'Бета', 'Альфа');
    await sendNote('a');
    expect(server.save.mock.lastCall?.[2]).not.toHaveProperty('content');
    expect(stored()).toMatchObject({ title: 'Бета', body: { content: text('начало') } });
  });

  test('ввод во время отправки уходит следующей и не считается чужой правкой', async () => {
    await open();
    type('первая');
    const sending = sendNote('a');
    type('вторая');
    await sending;
    expect(state()?.status).toBe('saving');
    await sendNote('a');
    await isSaved();
    expect(stored().body.content).toEqual(text('вторая'));
    expect(state()).toMatchObject({ problem: null, revision: 1 });
  });

  test('отказ сервера показывает ошибку, повтор отправляет', async () => {
    await open();
    type('важное');
    server.save.mockRejectedValueOnce(Object.assign(new Error(), { code: 'resource-exhausted' }));
    await sendNote('a');
    expect(state()?.status).toBe('failed');
    await sendNote('a');
    expect(state()?.status).toBe('saved');
  });

  test('слишком большая заметка остаётся в черновике', async () => {
    await open();
    type('много');
    server.save.mockRejectedValueOnce(Object.assign(new Error(), { name: 'ContentTooLargeError' }));
    await sendNote('a');
    expect(state()?.status).toBe('tooLarge');
    expect(await sendAllNotes()).toBe(true);
  });

  test('без сети правка ждёт подключения', async () => {
    await open();
    setOnline(false);
    type('в поезде');
    await sendNote('a');
    expect(state()?.status).toBe('offline');
    expect(server.save).not.toHaveBeenCalled();
    setOnline(true);
    await isSaved();
    expect(stored().body.content).toEqual(text('в поезде'));
  });

  test('потерянный ответ не превращает свою запись в чужую', async () => {
    await open();
    type('дошло');
    // Сервер записал, но ни подписка, ни ответ до браузера не дошли
    server.save.mockImplementationOnce(async () => {
      stored().body = { ...stored().body, content: text('дошло'), version: '000900' };
      throw Object.assign(new Error(), { code: 'unavailable' });
    });
    await sendNote('a');
    expect(state()?.status).toBe('offline');
    type('дошло и ещё');
    await sendNote('a');
    await isSaved();
    expect(state()?.problem).toBeNull();
    expect(stored().body.content).toEqual(text('дошло и ещё'));
  });
});

describe('правки с двух устройств', () => {
  test('чужая правка появляется сама, если своих нет', async () => {
    await open();
    server.put('a', 'Альфа', text('чужое'));
    expect(state()).toMatchObject({ revision: 2, problem: null });
    expect(getNoteSession('a')?.getNote().content).toEqual(text('чужое'));
  });

  test('разные правки названия и текста объединяются', async () => {
    await open();
    editNoteTitle('a', 'Моё название', 'Альфа');
    server.put('a', 'Альфа', text('чужой текст'));
    await sendNote('a');
    await isSaved();
    expect(stored()).toMatchObject({ title: 'Моё название', body: { content: text('чужой текст') } });
    expect(getNoteSession('a')?.getNote().content).toEqual(text('чужой текст'));
  });

  test('разные правки одного названия спрашивают', async () => {
    await open();
    editNoteTitle('a', 'Моё', 'Альфа');
    server.put('a', 'Чужое', text('начало'));
    await sendNote('a');
    expect(state()?.problem).toMatchObject({ kind: 'conflict', title: 'Чужое' });
  });

  async function conflict() {
    await open();
    type('моё');
    server.put('a', 'Альфа', text('чужое'));
    await expect.poll(() => state()?.problem).toMatchObject({ kind: 'conflict' });
    expect(stored().body.content).toEqual(text('чужое'));
  }

  test('при конфликте отправка стоит, черновик цел, правка продолжается', async () => {
    await conflict();
    type('моё и ещё');
    await sendNote('a');
    expect(stored().body.content).toEqual(text('чужое'));
    expect(await sendAllNotes()).toBe(false);
  });

  test('«Оставить мою»', async () => {
    await conflict();
    getNoteSession('a')!.keepMine();
    await isSaved();
    expect(stored().body.content).toEqual(text('моё'));
    expect(state()).toMatchObject({ problem: null, revision: 1 });
  });

  test('«Загрузить другую»', async () => {
    await conflict();
    getNoteSession('a')!.loadOther();
    expect(state()).toMatchObject({ problem: null, status: 'saved', revision: 2 });
    expect(getNoteSession('a')!.getNote().content).toEqual(text('чужое'));
    expect(await sendAllNotes()).toBe(true);
  });

  test('если во время выбора другую версию снова изменили, спрашивает ещё раз', async () => {
    await conflict();
    server.put('a', 'Альфа', text('чужое 2'));
    getNoteSession('a')!.keepMine();
    await expect.poll(() => state()?.problem).toMatchObject({ current: { content: text('чужое 2') } });
  });

  test('удалённая заметка с правками спрашивает, без правок нет', async () => {
    await open();
    type('моё');
    server.remove('a');
    leave();
    await expect.poll(() => state()?.problem).toEqual({ kind: 'missing' });
    getNoteSession('a')!.discard();
    expect(state()).toBeUndefined();
  });
});

describe('черновик закрытой вкладки', () => {
  const draft = (values: Partial<Draft> = {}) => ({
    ...{ uid: 'anna', noteId: 'a', title: null, content: text('черновик'), isContentEdited: true, schemaVersion: 1 },
    base: { version: stored().body.version, hash: hashOf(text('начало')), title: 'Альфа' },
    sent: [],
    ...values,
  });

  test('отправляется при следующем запуске, даже если заметку не открывали', async () => {
    await putDraft(draft());
    stopSync = startNoteSync(anna);
    await expect.poll(() => stored().body.content).toEqual(text('черновик'));
    await expect.poll(() => state()).toBeUndefined();
  });

  test('без сети открывается вместе с правками', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await putDraft(draft({ title: 'Новое' }));
    await open();
    expect(state()).toMatchObject({ status: 'offline', title: 'Новое' });
    expect(getNoteSession('a')!.getNote()).toMatchObject({ title: 'Новое', content: text('черновик') });
  });

  test('поверх чужой версии спрашивает', async () => {
    await putDraft(draft());
    server.put('a', 'Альфа', text('чужое'));
    stopSync = startNoteSync(anna);
    await expect.poll(() => state()?.problem).toMatchObject({ kind: 'conflict' });
  });

  test('чужой черновик не виден', async () => {
    await putDraft(draft({ uid: 'boris' }));
    expect(await claimDrafts('anna')).toEqual([]);
    expect(await claimDrafts('boris')).toHaveLength(1);
  });
});

import { SCHEMA_VERSION } from '@launchtab/editor/schema-version';
import type * as Firebase from '@launchtab/firebase';
import type { Note } from '@launchtab/firebase';
import { toast } from '@launchtab/ui/components/sonner';
import { useAccount } from '@/account/store';
import { currentDictionary, write } from '@/data/write';
import { getNotes, getSpaces, ownNotes, rememberNewNote, useSelectedSpace, visibleNotes, waitForNote } from './data';
import { discardNote, editNoteTitle, getNoteSession } from './sync';

export const MAX_NOTE_TITLE = 100;

const EMPTY_DOCUMENT = { type: 'doc', content: [{ type: 'paragraph' }] };

/** Выбор сразу действует в этой вкладке и запоминается в профиле для других устройств. */
export function selectSpace(spaceId: string) {
  const current = useSelectedSpace.getState().spaceId ?? useAccount.getState().lastSpaceId;
  useSelectedSpace.setState({ spaceId });
  if (spaceId !== current) void write((api, store) => api.updatePreferences(store, { lastSpaceId: spaceId }));
}

export const createSpace = (name: string) =>
  write((api, store) => {
    const spaces = getSpaces();
    const id = api.newId(store);
    const saved = api.createSpace(store, id, { name, order: api.orderAt(spaces, spaces.length) });
    selectSpace(id);
    return saved;
  });

export const renameSpace = (spaceId: string, name: string) =>
  write(({ updateSpace }, store) => updateSpace(store, spaceId, { name }));

/** index: место среди остальных спейсов. */
export const moveSpace = (spaceId: string, index: number) =>
  write(({ orderAt, updateSpace }, store) => {
    const others = getSpaces().filter((space) => space.id !== spaceId);
    return updateSpace(store, spaceId, { order: orderAt(others, index) });
  });

/** Без сети удаление недоступно: картинки и открытые копии могли бы остаться. */
export function requireNetwork(): boolean {
  if (navigator.onLine) return true;
  toast.error(currentDictionary().notes.needsNetwork);
  return false;
}

export const deleteSpace = (spaceId: string) =>
  write(async (api, store) => {
    const spaces = getSpaces();
    const index = spaces.findIndex((space) => space.id === spaceId);
    const neighbor = spaces[index + 1] ?? spaces[index - 1];
    ownNotes(getNotes(), spaceId).forEach((note) => discardNote(note.id));
    await api.deleteSpace(store, spaceId);
    if (neighbor) selectSpace(neighbor.id);
  });

/** Заметка встаёт в конец спейса. onCreated получает ID, когда она уже есть в списке. */
export const createNote = (spaceId: string, onCreated: (noteId: string) => void) =>
  write((api, store) => {
    const notes = ownNotes(getNotes(), spaceId);
    const id = api.newId(store);
    rememberNewNote(id);
    void waitForNote(id).then(() => onCreated(id));
    const values = { spaceId, title: '', order: api.orderAt(notes, notes.length) };
    return api.createNote(store, id, values, EMPTY_DOCUMENT, SCHEMA_VERSION);
  });

/** Название открытой заметки сохраняется вместе с её текстом. */
export function renameNote(note: Note, title: string) {
  if (getNoteSession(note.id)) editNoteTitle(note.id, title, note.title);
  else void write((api, store) => api.renameNote(store, note.id, title));
}

/**
 * Сохраняет неотправленные правки новой заметкой рядом с исходной. Если исходную удалили, копия встаёт
 * в конец выбранного спейса.
 */
export async function saveAsCopy(noteId: string) {
  const session = getNoteSession(noteId);
  if (!session || !requireNetwork()) return;
  const t = currentDictionary().notes;
  const source = getNotes().find((note) => note.id === noteId);
  const spaces = getSpaces();
  const spaceId = source?.spaceId ?? useSelectedSpace.getState().spaceId ?? useAccount.getState().lastSpaceId;
  const space = spaces.find(({ id }) => id === spaceId) ?? spaces[0];
  if (!space) {
    toast.error(t.noSpaces);
    return;
  }
  const { content, schemaVersion, title } = session.getNote();
  const isCopied = await write(async (api, store) => {
    const notes = ownNotes(getNotes(), space.id);
    const index = source ? notes.indexOf(source) + 1 : notes.length;
    const values = {
      spaceId: space.id,
      title: source ? t.copyTitle(title.slice(0, MAX_NOTE_TITLE - 10)) : title,
      order: api.orderAt(notes, index),
    };
    await api.createNoteCopy(store, api.newId(store), values, content, schemaVersion);
  });
  if (!isCopied) return;
  if (source) session.loadOther();
  else session.discard();
  toast.success(t.copySaved);
}

export const setNoteLocked = (noteId: string, isLocked: boolean) =>
  write((api, store) => api.updateNote(store, noteId, { isLocked }));

/** index: место среди остальных заметок спейса. Без него заметка встаёт в конец. */
export const moveNote = (noteId: string, spaceId: string, index?: number) =>
  write((api, store) => {
    const others = ownNotes(getNotes(), spaceId).filter((note) => note.id !== noteId);
    const order = api.orderAt(others, Math.min(index ?? others.length, others.length));
    return api.updateNote(store, noteId, { spaceId, order });
  });

/** offset: -1 выше, 1 ниже. */
export function shiftNote(note: Note, screenSpaceId: string, offset: -1 | 1) {
  const index = visibleNotes(getSpaces(), getNotes(), screenSpaceId).findIndex((item) => item.id === note.id);
  return moveNote(note.id, screenSpaceId, index + offset);
}

export type PublishProblem = 'offline' | 'unsaved' | 'failed';

async function changePublication(
  run: (api: typeof Firebase, store: Firebase.UserStore) => Promise<void>,
): Promise<PublishProblem | null> {
  const { store } = useAccount.getState();
  if (!navigator.onLine) return 'offline';
  try {
    await run(await import('@launchtab/firebase'), store!);
    return null;
  } catch {
    return 'failed';
  }
}

/** Публикует то, что сохранено на сервере, поэтому сначала отправляет правки. */
export async function publishNote(noteId: string) {
  const session = getNoteSession(noteId);
  if (navigator.onLine && session && !(await session.flush())) return 'unsaved';
  return changePublication((api, store) => api.publishNote(store, noteId));
}

export const unpublishNote = (noteId: string) => changePublication((api, store) => api.unpublishNote(store, noteId));

export function deleteNote(noteId: string) {
  discardNote(noteId);
  return write((api, store) => api.deleteNote(store, noteId));
}

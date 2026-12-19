import { SCHEMA_VERSION } from '@launchtab/editor/schema-version';
import type { ContentNode, Note } from '@launchtab/firebase';
import { toast } from '@launchtab/ui/components/sonner';
import { useAccount } from '@/account/store';
import { currentDictionary, write } from '@/data/write';
import { getNotes, getSpaces, ownNotes, rememberNewNote, useSelectedSpace, visibleNotes, waitForNote } from './data';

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

export const saveNoteBody = (noteId: string, content: ContentNode) =>
  write((api, store) => api.saveNoteBody(store, noteId, content, SCHEMA_VERSION));

export const updateNote = (noteId: string, values: Partial<Pick<Note, 'title' | 'isLocked'>>) =>
  write((api, store) => api.updateNote(store, noteId, values));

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

export const deleteNote = (noteId: string) => write((api, store) => api.deleteNote(store, noteId));

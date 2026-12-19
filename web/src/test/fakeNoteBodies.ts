import type { ContentNode, NoteBody, NoteEdits, SaveResult, UserStore } from '@launchtab/firebase';
import { vi } from 'vitest';

interface StoredNote {
  title: string;
  body: NoteBody;
}

/** Содержимое заметок на «сервере» с версиями и подпиской. onSaved сообщает новое название списку заметок. */
export function fakeNoteBodies(onSaved: (noteId: string, title: string) => void = () => {}) {
  const notes = new Map<string, StoredNote>();
  const listeners = new Map<string, () => void>();
  let clock = 0;

  const put = (id: string, title: string, content: ContentNode, schemaVersion = 1) => {
    clock += 1;
    const times = { createdAt: new Date(0), updatedAt: new Date(clock * 60_000) };
    const version = String(clock).padStart(6, '0');
    notes.set(id, { title, body: { id, content, schemaVersion, version, ...times } });
    onSaved(id, title);
    listeners.get(id)?.();
  };

  return {
    notes,
    /** Запись с другого устройства. */
    put,
    remove: (id: string) => void notes.delete(id),
    clear: () => {
      notes.clear();
      listeners.clear();
    },
    watch: vi.fn(
      (_: UserStore, id: string, onData: (body: NoteBody | null, isFromCache: boolean) => void): (() => void) => {
        const emit = () => onData(notes.get(id)?.body ?? null, false);
        listeners.set(id, emit);
        emit();
        return () => void listeners.delete(id);
      },
    ),
    save: vi.fn(async (_: UserStore, id: string, edits: NoteEdits, base: string | null): Promise<SaveResult> => {
      const note = notes.get(id);
      if (!note) return { status: 'missing' };
      if (note.body.version !== base) return { status: 'changed', current: note.body, title: note.title };
      const { title = note.title, content = note.body.content } = edits;
      put(id, title, content, edits.content ? edits.schemaVersion : note.body.schemaVersion);
      return { status: 'saved' };
    }),
  };
}

import type { Note, Space } from '@launchtab/firebase';
import { create } from 'zustand';
import { useAccount } from '@/account/store';
import { itemsOnScreen } from '@/data/containers';
import { queryClient } from '@/data/queryClient';
import { readList } from '@/data/read';
import { useSubscription } from '@/data/subscriptions';

const SPACES = 'spaces';
const NOTES = 'notes';

export const useSpaces = () =>
  useSubscription<Space[]>(SPACES, async () => (await import('@launchtab/firebase')).watchSpaces);
export const useNotes = () =>
  useSubscription<Note[]>(NOTES, async () => (await import('@launchtab/firebase')).watchNotes);

export const getSpaces = () => readList<Space>(SPACES);
export const getNotes = () => readList<Note>(NOTES);

export const ownNotes = (notes: Note[], spaceId: string) => notes.filter((note) => note.spaceId === spaceId);
export const visibleNotes = (spaces: Space[], notes: Note[], spaceId: string) =>
  itemsOnScreen(spaces, notes, (note) => note.spaceId, spaceId);

/** Выбор в этой вкладке. null, пока пользователь не выбирал: тогда действует выбор из профиля. */
export const useSelectedSpace = create<{ spaceId: string | null }>()(() => ({ spaceId: null }));

/** Выбранный спейс, а если его удалили, первый. */
export function useCurrentSpace(spaces: Space[]): Space | undefined {
  const selectedId = useSelectedSpace((state) => state.spaceId);
  const lastId = useAccount((state) => state.lastSpaceId);
  return spaces.find((space) => space.id === (selectedId ?? lastId)) ?? spaces[0];
}

let newNoteId: string | null = null;

/** Запоминается до записи: заметка может открыться раньше, чем создавший её код выполнит переход. */
export const rememberNewNote = (noteId: string) => {
  newNoteId = noteId;
};

/** true один раз, при первом открытии только что созданной заметки. */
export function takeNewNote(noteId: string): boolean {
  if (newNoteId !== noteId) return false;
  newNoteId = null;
  return true;
}

/** Созданная заметка появляется в подписке чуть позже записи. */
export function waitForNote(noteId: string): Promise<void> {
  const isListed = () => getNotes().some((note) => note.id === noteId);
  if (isListed()) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = queryClient.getQueryCache().subscribe(() => {
      if (!isListed()) return;
      stop();
      resolve();
    });
  });
}

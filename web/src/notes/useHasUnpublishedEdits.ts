import type { Note } from '@launchtab/firebase';
import { useNoteStates } from './sync/state';

/** Изменились ли название или текст после публикации. Перенос в другой спейс не считается. */
export function useHasUnpublishedEdits({ id, publishedAt }: Note): boolean {
  return useNoteStates((states) => {
    const state = states[id];
    if (!publishedAt || !state) return false;
    return state.status !== 'saved' || (state.savedAt !== null && state.savedAt > publishedAt);
  });
}

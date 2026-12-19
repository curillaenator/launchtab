import type { NoteBody } from '@launchtab/firebase';
import { create } from 'zustand';
import type { LoadedImages } from '../noteImages';

export type SaveStatus = 'saved' | 'saving' | 'offline' | 'failed' | 'tooLarge';

export type Problem =
  /** Другая версия записана раньше, чем отправились свои правки. */
  | { kind: 'conflict'; current: NoteBody; title: string }
  /** Заметку удалили на другом устройстве. */
  | { kind: 'missing' };

/** Что видно о заметке на странице. */
export interface NoteState {
  /** offline: в этом браузере заметка ещё не открывалась, нужна сеть. */
  phase: 'loading' | 'offline' | 'error' | 'ready';
  /** Меняется, когда вместо документа в редакторе нужно показать другой. */
  revision: number;
  /** Название, которого ещё нет в списке заметок. */
  title: string | null;
  images: LoadedImages | null;
  status: SaveStatus;
  /** Когда содержимое или название последний раз записаны на сервер. */
  savedAt: Date | null;
  problem: Problem | null;
  /** Окно с выбором закрыли, не выбрав. */
  isPostponed: boolean;
}

export const INITIAL_STATE: NoteState = {
  phase: 'loading',
  revision: 0,
  title: null,
  images: null,
  status: 'saved',
  savedAt: null,
  problem: null,
  isPostponed: false,
};

/** Заметки, которые открыты или ещё не отправлены. */
export const useNoteStates = create<Record<string, NoteState | undefined>>()(() => ({}));

/** true: выбрать версию позже. Черновик остаётся, отправка стоит. */
export const postponeProblem = (noteId: string, isPostponed: boolean) => {
  const state = useNoteStates.getState()[noteId];
  if (state) useNoteStates.setState({ [noteId]: { ...state, isPostponed } });
};

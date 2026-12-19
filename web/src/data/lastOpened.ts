import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface LastOpened {
  linkGroupId: string | null;
  noteId: string | null;
  isNoteListHidden: boolean;
}

/** Что было открыто в этом браузере. На других устройствах может отличаться, поэтому не в профиле. */
export const useLastOpened = create<LastOpened>()(
  persist((): LastOpened => ({ linkGroupId: null, noteId: null, isNoteListHidden: false }), {
    name: 'launchtab:last-opened',
    version: 1,
  }),
);

/** При выходе: следующему пользователю браузера это знать не нужно. */
export const forgetLastOpened = () => useLastOpened.setState(useLastOpened.getInitialState());

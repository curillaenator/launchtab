import type { Note } from '@launchtab/firebase';
import { useEffect, useRef } from 'react';
import { useDictionary } from '@/i18n/useDictionary';
import { MAX_NOTE_TITLE } from './actions';
import { takeNewNote } from './data';
import { editNoteTitle } from './sync';
import { useNoteStates } from './sync/state';

/** Название правится прямо на странице и сохраняется вместе с текстом. */
export function NoteTitle({ note }: { note: Note }) {
  const t = useDictionary().notes;
  const field = useRef<HTMLTextAreaElement>(null);
  const state = useNoteStates((states) => states[note.id]);
  const title = state?.title ?? note.title;

  useEffect(() => {
    if (takeNewNote(note.id)) field.current?.focus();
  }, [note.id]);

  return (
    <textarea
      ref={field}
      aria-label={t.title}
      placeholder={t.untitled}
      rows={1}
      maxLength={MAX_NOTE_TITLE}
      // Без содержимого черновик не собрать
      readOnly={note.isLocked || !state || state.phase === 'offline' || state.phase === 'error'}
      value={title}
      className='field-sizing-content w-full resize-none bg-transparent text-3xl font-semibold break-words outline-none placeholder:text-muted-foreground'
      // Название в одну строку: перенос приходит и из буфера обмена
      onChange={(event) => editNoteTitle(note.id, event.target.value.replace(/\s*\n\s*/g, ' '), note.title)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.preventDefault();
      }}
      onBlur={() => {
        if (title.trim() !== title) editNoteTitle(note.id, title.trim(), note.title);
      }}
    />
  );
}

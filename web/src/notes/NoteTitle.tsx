import type { Note } from '@launchtab/firebase';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useDictionary } from '@/i18n/useDictionary';
import { updateNote } from './actions';
import { takeNewNote } from './data';
import { MAX_NOTE_TITLE } from './NoteMenu';

const SAVE_DELAY = 1000;

/** Название правится прямо на странице. Пока поле меняют здесь, чужие правки его не трогают. */
export function NoteTitle({ note }: { note: Note }) {
  const t = useDictionary().notes;
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [savedTitle, setSavedTitle] = useState(note.title);

  // Своя правка дошла до списка или пришла чужая: черновик больше не нужен
  if (savedTitle !== note.title) {
    setSavedTitle(note.title);
    if (!isFocused) setDraft(null);
  }

  function save() {
    const title = draft?.trim();
    if (title !== undefined && title !== note.title) void updateNote(note.id, { title });
  }
  const saveLatest = useEffectEvent(save);

  useEffect(() => {
    if (draft === null) return;
    const timer = setTimeout(() => saveLatest(), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && saveLatest();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      saveLatest();
    };
  }, []);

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
      readOnly={note.isLocked}
      value={draft ?? note.title}
      className='field-sizing-content w-full resize-none bg-transparent text-3xl font-semibold break-words outline-none placeholder:text-muted-foreground'
      // Название в одну строку: перенос приходит и из буфера обмена
      onChange={(event) => setDraft(event.target.value.replace(/\s*\n\s*/g, ' '))}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.preventDefault();
      }}
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        save();
      }}
    />
  );
}

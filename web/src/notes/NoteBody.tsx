import { NoteEditor } from '@launchtab/editor';
import type { Note } from '@launchtab/firebase';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { usePreferences } from '@/preferences/store';
import { secretVault } from '@/vault/secretVault';
import type { LoadedImages } from './noteImages';
import { editNoteContent, getNoteSession } from './sync';
import { useNoteStates } from './sync/state';

interface NoteBodyProps {
  note: Note;
  notes: Note[];
  images: LoadedImages;
}

/** Открывается, когда содержимое загружено. */
export default function NoteBody(props: NoteBodyProps) {
  const { note, images } = props;
  const language = usePreferences((state) => state.language);
  const revision = useNoteStates((state) => state[note.id]?.revision);
  useEffect(() => images.hold(), [images]);

  // Новый редактор берёт документ из сеанса, вместе с неотправленными правками
  return <Editor key={`${revision}-${note.isLocked}-${language}`} {...props} language={language} />;
}

function Editor({ note, notes, images, language }: NoteBodyProps & { language: 'ru' | 'en' }) {
  const navigate = useNavigate();
  const [{ content, schemaVersion }] = useState(() => getNoteSession(note.id)!.getNote());

  return (
    <NoteEditor
      content={content}
      schemaVersion={schemaVersion}
      isEditable={!note.isLocked}
      language={language}
      vault={secretVault}
      images={images}
      notes={notes.filter((item) => item.id !== note.id)}
      onNavigate={navigate}
      onChange={(getContent) => editNoteContent(note.id, getContent, note.title)}
    />
  );
}

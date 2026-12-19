import { NoteEditor } from '@launchtab/editor';
import type { ContentNode, Note } from '@launchtab/firebase';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useAccount } from '@/account/store';
import { ErrorState } from '@/components/ErrorState';
import { usePreferences } from '@/preferences/store';
import { secretVault } from '@/vault/secretVault';
import { saveNoteBody } from './actions';
import { openNoteImages } from './noteImages';
import { NoteBodySkeleton } from './NoteBodySkeleton';

const SAVE_DELAY = 1000;

export default function NoteBody({ note, notes }: { note: Note; notes: Note[] }) {
  const language = usePreferences((state) => state.language);
  const store = useAccount((state) => state.store)!;
  const navigate = useNavigate();
  const body = useQuery({
    queryKey: ['noteBody', note.id],
    queryFn: async () => {
      const api = await import('@launchtab/firebase');
      const data = await api.getNoteBody(store, note.id);
      return data && { ...data, images: openNoteImages(api, store, note.id) };
    },
    // Редактор читает документ один раз, при открытии он должен быть свежим
    gcTime: 0,
    staleTime: Infinity,
  });

  const pending = useRef<(() => ContentNode) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function save() {
    clearTimeout(timer.current);
    if (pending.current) void saveNoteBody(note.id, pending.current());
    pending.current = null;
  }
  const saveLatest = useEffectEvent(save);
  useEffect(() => () => saveLatest(), []);

  const images = body.data?.images;
  useEffect(() => images?.hold(), [images]);

  if (body.data) {
    return (
      <NoteEditor
        content={body.data.content}
        schemaVersion={body.data.schemaVersion}
        isEditable={!note.isLocked}
        language={language}
        vault={secretVault}
        images={body.data.images}
        notes={notes.filter((item) => item.id !== note.id)}
        onNavigate={navigate}
        onChange={(getContent) => {
          pending.current = getContent;
          clearTimeout(timer.current);
          timer.current = setTimeout(save, SAVE_DELAY);
        }}
      />
    );
  }
  if (body.isPending) return <NoteBodySkeleton />;
  return <ErrorState onRetry={body.refetch} />;
}

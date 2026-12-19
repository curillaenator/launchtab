import { NoteEditor } from '@launchtab/editor';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { PANEL_CLASS } from '@/backgrounds/panel';
import { useDictionary } from '@/i18n/useDictionary';
import { usePreferences } from '@/preferences/store';
import { secretVault } from '@/vault/secretVault';
import { createNoteImages } from './noteImages';
import { NoteBodySkeleton } from './NoteBodySkeleton';

/** Открытая копия заметки: вход не нужен, править нельзя. */
export default function PublishedNote({ noteId }: { noteId: string }) {
  const t = useDictionary().notes;
  const language = usePreferences((state) => state.language);
  const navigate = useNavigate();
  const published = useQuery({
    queryKey: ['publishedNote', noteId],
    queryFn: async () => {
      const [api, { firebaseClient }] = await Promise.all([import('@launchtab/firebase'), import('@/firebase')]);
      const note = await api.getPublishedNote(firebaseClient.db, noteId);
      const loadOne = (imageId: string) => api.getPublishedImage(firebaseClient.db, noteId, imageId);
      return note && { ...note, images: createNoteImages({ loadOne }) };
    },
    gcTime: 0,
  });
  const images = published.data?.images;
  useEffect(() => images?.hold(), [images]);

  if (published.isPending) return <NoteBodySkeleton />;
  if (published.isError) return <ErrorState onRetry={published.refetch} />;
  // Одинаково для закрытой, удалённой и несуществующей заметки
  if (!published.data) return <EmptyState title={t.unavailable} text={t.unavailableText} />;

  const { title, content, schemaVersion, updatedAt, images: shownImages } = published.data;
  return (
    <article className={`md:scene:p-6 mx-auto flex max-w-3xl flex-col gap-4 ${PANEL_CLASS}`}>
      <h1 className='text-3xl font-semibold break-words'>{title || t.untitled}</h1>
      <p className='text-sm text-muted-foreground'>
        {t.publishedOn(new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(updatedAt))}
      </p>
      <NoteEditor
        key={language}
        content={content}
        schemaVersion={schemaVersion}
        isEditable={false}
        language={language}
        vault={secretVault}
        images={shownImages}
        onNavigate={navigate}
      />
    </article>
  );
}

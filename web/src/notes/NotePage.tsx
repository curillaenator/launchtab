import type { Note } from '@launchtab/firebase';
import { Button, buttonVariants } from '@launchtab/ui/components/button';
import { ChevronLeftIcon, PanelLeftIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useEffectEvent } from 'react';
import { Link, Navigate, useOutletContext, useParams } from 'react-router';
import { ErrorState } from '@/components/ErrorState';
import { useActionsMenu } from '@/components/useActionsMenu';
import { useLastOpened } from '@/data/lastOpened';
import { PANEL_CLASS } from '@/backgrounds/panel';
import { useDictionary } from '@/i18n/useDictionary';
import { selectSpace } from './actions';
import { visibleNotes } from './data';
import { NoteBodySkeleton } from './NoteBodySkeleton';
import { NoteMenu } from './NoteMenu';
import type { NotesContext } from './NotesPage';
import { NoteTitle } from './NoteTitle';
import { SaveStatus } from './SaveStatus';
import { getNoteSession, openNote, sendNote } from './sync';
import { useNoteStates } from './sync/state';
import { useHasUnpublishedEdits } from './useHasUnpublishedEdits';

// Редактор, подсветка кода и схема документа нужны только на этой странице
const NoteBody = lazy(() => import('./NoteBody'));
const PublishedNote = lazy(() => import('./PublishedNote'));

/** Своя заметка, а если такой нет, открытая копия чужой. */
export function NotePage() {
  const { noteId } = useParams();
  const context = useOutletContext<NotesContext | null>();
  const lastNoteId = useLastOpened((state) => state.noteId);
  const note = context?.notes.find((item) => item.id === noteId);

  if (note) return <OwnNote key={note.id} note={note} {...context!} />;
  // Открытую заметку только что удалили: здесь или на другом устройстве
  if (context && noteId === lastNoteId) return <Navigate to='/notes' replace />;
  return (
    <>
      {/* React переносит его в head */}
      <meta name='robots' content='noindex' />
      <Suspense fallback={<NoteBodySkeleton />}>
        <PublishedNote key={noteId} noteId={noteId!} />
      </Suspense>
    </>
  );
}

function OwnNote({ note, notes, spaces }: NotesContext & { note: Note }) {
  const t = useDictionary().notes;
  const menu = useActionsMenu();
  const hasUnpublishedEdits = useHasUnpublishedEdits(note);
  const isListHidden = useLastOpened((state) => state.isNoteListHidden);
  // Заметка без спейса видна в первом
  const spaceId = spaces.find((space) => space.id === note.spaceId)?.id ?? spaces[0]?.id;
  const neighbors = spaceId ? visibleNotes(spaces, notes, spaceId) : [note];

  // Только при открытии: если открытую заметку перенесли, список остаётся на месте
  const onOpen = useEffectEvent(() => {
    useLastOpened.setState({ noteId: note.id });
    if (spaceId) selectSpace(spaceId);
  });
  useEffect(() => onOpen(), []);
  useEffect(() => openNote(note.id), [note.id]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // По коду клавиши: в русской раскладке на ней «ы»
      if (event.code !== 'KeyS' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void sendNote(note.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [note.id]);

  return (
    <article className={`md:scene:p-6 mx-auto flex max-w-3xl flex-col gap-4 ${PANEL_CLASS}`}>
      <div className='flex items-center gap-1'>
        <Link
          to='/notes'
          aria-label={t.back}
          className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-10 md:hidden' })}
        >
          <ChevronLeftIcon aria-hidden />
        </Link>
        <Button
          variant='ghost'
          size='icon'
          className='size-10 max-md:hidden'
          aria-label={isListHidden ? t.showList : t.hideList}
          title={isListHidden ? t.showList : t.hideList}
          aria-expanded={!isListHidden}
          onClick={() => useLastOpened.setState({ isNoteListHidden: !isListHidden })}
        >
          <PanelLeftIcon aria-hidden />
        </Button>
        <SaveStatus noteId={note.id} />
        <div className='ml-auto flex items-center gap-1'>
          <NoteMenu
            note={note}
            index={neighbors.findIndex((item) => item.id === note.id)}
            count={neighbors.length}
            spaceId={spaceId ?? note.spaceId}
            spaces={spaces}
            menu={menu}
          />
        </div>
      </div>
      <NoteTitle note={note} />
      {hasUnpublishedEdits && <p className='text-sm text-muted-foreground'>{t.hasUnpublishedEdits}</p>}
      <OwnNoteBody note={note} notes={notes} />
    </article>
  );
}

function OwnNoteBody({ note, notes }: Pick<NotesContext, 'notes'> & { note: Note }) {
  const t = useDictionary().notes;
  const state = useNoteStates((states) => states[note.id]);

  if (state?.phase === 'error') return <ErrorState onRetry={() => getNoteSession(note.id)?.retryLoading()} />;
  if (state?.phase === 'offline') return <p className='py-16 text-center text-muted-foreground'>{t.notInCache}</p>;
  if (state?.phase !== 'ready' || !state.images) return <NoteBodySkeleton />;
  return (
    <Suspense fallback={<NoteBodySkeleton />}>
      <NoteBody note={note} notes={notes} images={state.images} />
    </Suspense>
  );
}

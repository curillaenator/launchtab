import type { Note, Space } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { Skeleton } from '@launchtab/ui/components/skeleton';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Outlet, useParams } from 'react-router';
import { signIn } from '@/account/actions';
import { useAccount } from '@/account/store';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { useMediaQuery, WIDE_SCREEN } from '@/components/useMediaQuery';
import { useLastOpened } from '@/data/lastOpened';
import { useDictionary } from '@/i18n/useDictionary';
import { useCurrentSpace, useNotes, useSpaces, visibleNotes } from './data';
import { CreateSpaceDialog } from './SpaceSwitcher';
import { SyncProblemDialog } from './SyncProblemDialog';

const loadList = () => import('./NoteList');
const NoteList = lazy(loadList);

export interface NotesContext {
  spaces: Space[];
  notes: Note[];
}

/** Список и заметка: рядом на широком экране, по отдельности на телефоне. */
export function NotesPage() {
  const { account, notes: t } = useDictionary();
  const { noteId } = useParams();
  const isSignedOut = useAccount((state) => state.user === null);
  const spaces = useSpaces();
  const notes = useNotes();

  useEffect(() => {
    if (!isSignedOut) void loadList();
  }, [isSignedOut]);

  if (isSignedOut) {
    if (noteId) return <Outlet context={null} />;
    return (
      <EmptyState title={t.guestTitle} text={t.guestText}>
        <Button className='h-10' onClick={signIn}>
          {account.signInWithGoogle}
        </Button>
      </EmptyState>
    );
  }
  if (spaces.data && notes.data) return <Notes spaces={spaces.data} notes={notes.data} />;
  if (spaces.isError || notes.isError) {
    const retry = () => [spaces, notes].forEach((query) => query.isError && query.refetch());
    return <ErrorState onRetry={retry} />;
  }
  return <NotesSkeleton />;
}

function Notes({ spaces, notes }: NotesContext) {
  const t = useDictionary().notes;
  const { noteId } = useParams();
  const isWide = useMediaQuery(WIDE_SCREEN);
  const current = useCurrentSpace(spaces);
  const lastNoteId = useLastOpened((state) => state.noteId);
  const isListHidden = useLastOpened((state) => state.isNoteListHidden);
  const [isCreating, setIsCreating] = useState(false);
  const context: NotesContext = { spaces, notes };

  // На широком экране рядом со списком всегда есть заметка: последняя или первая
  if (!noteId && isWide && current) {
    const target = notes.find((note) => note.id === lastNoteId) ?? visibleNotes(spaces, notes, current.id)[0];
    if (target) return <Navigate to={`/notes/${target.id}`} replace />;
  }

  const list = current ? (
    <Suspense fallback={<ListSkeleton />}>
      <NoteList spaces={spaces} current={current} notes={notes} />
    </Suspense>
  ) : (
    <EmptyState text={t.noSpaces}>
      <Button className='h-10' onClick={() => setIsCreating(true)}>
        {t.createSpace}
      </Button>
      {isCreating && <CreateSpaceDialog onClose={() => setIsCreating(false)} />}
    </EmptyState>
  );

  return (
    <div className='flex min-w-0 gap-8'>
      <h1 className='sr-only'>Notes</h1>
      <aside
        className={`w-full shrink-0 md:sticky md:top-22 md:max-h-[calc(100svh-7rem)] md:w-64 md:self-start md:overflow-y-auto md:p-1 ${noteId ? 'max-md:hidden' : ''} ${isListHidden && noteId ? 'md:hidden' : ''}`}
      >
        {list}
      </aside>
      <div className={`min-w-0 flex-1 ${noteId ? '' : 'max-md:hidden'}`}>
        <Outlet context={context} />
      </div>
      <SyncProblemDialog />
    </div>
  );
}

const ListSkeleton = () => (
  <div className='flex flex-col gap-2'>
    {Array.from({ length: 6 }, (_, index) => (
      <Skeleton key={index} className='h-10' />
    ))}
  </div>
);

function NotesSkeleton() {
  const { common } = useDictionary();

  return (
    <div role='status' aria-label={common.loading} className='flex gap-8'>
      <div className='w-full shrink-0 md:w-64'>
        <ListSkeleton />
      </div>
      <div className='hidden flex-1 flex-col gap-4 md:flex'>
        <Skeleton className='h-10 w-1/2' />
        <Skeleton className='h-40' />
      </div>
    </div>
  );
}

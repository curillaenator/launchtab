import { Button } from '@launchtab/ui/components/button';
import { useDictionary } from '@/i18n/useDictionary';
import { sendNote } from './sync';
import { postponeProblem, useNoteStates } from './sync/state';

/** Где сейчас последняя правка: на сервере, в пути или только в этом браузере. */
export function SaveStatus({ noteId }: { noteId: string }) {
  const { common, notes: t } = useDictionary();
  const state = useNoteStates((states) => states[noteId]);
  if (state?.phase !== 'ready') return null;

  const { status, problem } = state;
  const isAlarming = problem !== null || status === 'failed' || status === 'tooLarge';
  return (
    <div className='flex min-w-0 items-center gap-2 text-sm text-muted-foreground'>
      {/* «Сохраняется» и «Сохранено» сменяются каждые несколько секунд, озвучивать их не нужно */}
      <p role={isAlarming || status === 'offline' ? 'status' : undefined}>
        {problem ? t.hasOtherVersion : t.saveStatus[status]}
      </p>
      {problem && (
        <Button variant='outline' className='h-10' onClick={() => postponeProblem(noteId, false)}>
          {t.choose}
        </Button>
      )}
      {!problem && status === 'failed' && (
        <Button variant='outline' className='h-10' onClick={() => sendNote(noteId)}>
          {common.retry}
        </Button>
      )}
    </div>
  );
}

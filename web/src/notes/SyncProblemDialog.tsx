import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@launchtab/ui/components/alert-dialog';
import { useRef, useState } from 'react';
import { useDictionary } from '@/i18n/useDictionary';
import { usePreferences } from '@/preferences/store';
import { saveAsCopy } from './actions';
import { discardNote, getNoteSession } from './sync';
import { postponeProblem, useNoteStates, type Problem } from './sync/state';

/** Спрашивает, что делать со своими правками, если заметку изменили или удалили на другом устройстве. */
export function SyncProblemDialog() {
  const states = useNoteStates();
  const found = Object.entries(states).find(([, state]) => state?.problem && !state.isPostponed);
  if (!found) return null;
  const [noteId, state] = found;
  return <ProblemDialog key={noteId} noteId={noteId} problem={state!.problem!} />;
}

function ProblemDialog({ noteId, problem }: { noteId: string; problem: Problem }) {
  const t = useDictionary().notes;
  const language = usePreferences((state) => state.language);
  const [isBusy, setIsBusy] = useState(false);
  const later = useRef<HTMLButtonElement>(null);
  const session = getNoteSession(noteId);
  const title = session?.getNote().title || t.untitled;
  const isConflict = problem.kind === 'conflict';

  async function copy() {
    setIsBusy(true);
    await saveAsCopy(noteId);
    setIsBusy(false);
  }
  const buttons = isConflict
    ? [
        { label: t.keepMine, run: () => session?.keepMine() },
        { label: t.loadOther, run: () => session?.loadOther() },
        { label: t.saveCopy, run: copy },
      ]
    : [
        { label: t.saveAsNew, run: copy },
        { label: t.discard, run: () => discardNote(noteId) },
      ];

  return (
    // Escape откладывает выбор: черновик цел, вернуться можно со страницы заметки
    <AlertDialog open onOpenChange={(open) => !open && !isBusy && postponeProblem(noteId, true)}>
      {/* Окно может появиться во время набора: пробел или Enter не должны выбрать версию */}
      <AlertDialogContent initialFocus={later}>
        <AlertDialogHeader>
          <AlertDialogTitle className='max-w-full break-words'>
            {isConflict ? t.conflictTitle(title) : t.missingTitle(title)}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isConflict
              ? t.conflictText(
                  new Intl.DateTimeFormat(language, { dateStyle: 'long', timeStyle: 'short' }).format(
                    problem.current.updatedAt,
                  ),
                )
              : t.missingText}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className='flex flex-col gap-2'>
          {buttons.map(({ label, run }) => (
            <AlertDialogAction key={label} variant='outline' className='h-10' disabled={isBusy} onClick={run}>
              {label}
            </AlertDialogAction>
          ))}
          <AlertDialogAction
            ref={later}
            variant='ghost'
            className='h-10'
            disabled={isBusy}
            onClick={() => postponeProblem(noteId, true)}
          >
            {t.decideLater}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

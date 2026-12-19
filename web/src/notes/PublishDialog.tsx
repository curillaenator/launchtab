import type { Note } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@launchtab/ui/components/dialog';
import { toast } from '@launchtab/ui/components/sonner';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useDictionary } from '@/i18n/useDictionary';
import { publishNote, unpublishNote, type PublishProblem } from './actions';
import { useHasUnpublishedEdits } from './useHasUnpublishedEdits';

/** Публикация, ссылка на открытую копию, её обновление и снятие. */
export function PublishDialog({ note, onClose }: { note: Note; onClose: () => void }) {
  const { settings, notes: t } = useDictionary();
  const [isOpen, setIsOpen] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<PublishProblem | null>(null);
  const hasEdits = useHasUnpublishedEdits(note);
  const address = `${location.origin}/notes/${note.id}`;

  async function run(action: (noteId: string) => Promise<PublishProblem | null>, message: string) {
    setIsBusy(true);
    const found = await action(note.id);
    setProblem(found);
    setIsBusy(false);
    if (!found) toast.success(message);
  }
  async function copy() {
    await navigator.clipboard.writeText(address);
    toast.success(t.linkCopied);
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !isBusy && setIsOpen(open)}
      onOpenChangeComplete={(open) => !open && onClose()}
    >
      <DialogContent closeLabel={settings.close}>
        <DialogHeader>
          <DialogTitle className='pr-8'>{note.publishedAt ? t.publication : t.publishTitle}</DialogTitle>
          <DialogDescription>{t.publishText}</DialogDescription>
        </DialogHeader>
        {note.publishedAt && (
          <Field
            label={t.address}
            value={address}
            readOnly
            hint={hasEdits ? t.hasUnpublishedEdits : undefined}
            onFocus={(event) => event.target.select()}
          />
        )}
        {problem && (
          <p role='alert' className='text-destructive'>
            {t.publishProblems[problem]}
          </p>
        )}
        <div className='flex flex-col gap-2'>
          {note.publishedAt ? (
            <>
              <Button className='h-10' onClick={copy}>
                {t.copyLink}
              </Button>
              <Button
                variant='outline'
                className='h-10'
                disabled={isBusy}
                onClick={() => run(publishNote, t.publicationUpdated)}
              >
                {t.updatePublication}
              </Button>
              <Button
                variant='outline'
                className='h-10'
                disabled={isBusy}
                onClick={() => run(unpublishNote, t.unpublished)}
              >
                {t.unpublish}
              </Button>
            </>
          ) : (
            <Button className='h-10' disabled={isBusy} onClick={() => run(publishNote, t.publishedNow)}>
              {t.publish}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

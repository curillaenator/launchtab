import { Button } from '@launchtab/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@launchtab/ui/components/dialog';
import { useState } from 'react';
import { useDictionary } from '@/i18n/useDictionary';
import { useMigration } from './store';

/** Что перенеслось не полностью. Показывается один раз, когда перенос закончен. */
export function MigrationReport() {
  const t = useDictionary();
  const problems = useMigration((state) => state.problems);
  const [isOpen, setIsOpen] = useState(true);
  if (problems.length === 0) return null;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={setIsOpen}
      onOpenChangeComplete={(open) => !open && useMigration.setState({ problems: [] })}
    >
      <DialogContent closeLabel={t.settings.close}>
        <DialogHeader>
          <DialogTitle className='pr-8'>{t.migration.reportTitle}</DialogTitle>
          <DialogDescription>{t.migration.reportText}</DialogDescription>
        </DialogHeader>
        <ul className='max-h-64 overflow-y-auto text-sm'>
          {problems.map(({ title, isLost }, index) => (
            <li key={index} className='flex justify-between gap-4 border-b py-2 last:border-0'>
              <span className='min-w-0 break-words'>{title}</span>
              <span className='shrink-0 text-muted-foreground'>{isLost ? t.migration.lost : t.migration.partial}</span>
            </li>
          ))}
        </ul>
        <DialogClose render={<Button className='h-10' />}>{t.migration.reportClose}</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

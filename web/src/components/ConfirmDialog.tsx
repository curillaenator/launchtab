import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@launchtab/ui/components/alert-dialog';
import { useState } from 'react';
import { useDictionary } from '@/i18n/useDictionary';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  /** Пока обещание не выполнено, окно открыто и кнопки недоступны. */
  onConfirm: () => Promise<unknown> | void;
  onClose: () => void;
}

/** Подтверждение необратимого действия. */
export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const t = useDictionary();
  const [isOpen, setIsOpen] = useState(true);
  const [isBusy, setIsBusy] = useState(false);

  async function confirm() {
    setIsBusy(true);
    await onConfirm();
    setIsOpen(false);
  }

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => !isBusy && setIsOpen(open)}
      onOpenChangeComplete={(open) => !open && onClose()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className='max-w-full break-words'>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className='h-10' disabled={isBusy}>
            {t.common.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant='destructive'
            className='h-10'
            disabled={isBusy}
            aria-busy={isBusy}
            onClick={confirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

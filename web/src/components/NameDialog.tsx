import { Button } from '@launchtab/ui/components/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@launchtab/ui/components/dialog';
import { useState, type FormEvent } from 'react';
import { useDictionary } from '@/i18n/useDictionary';
import { Field } from './Field';

interface NameDialogProps {
  title: string;
  submitLabel: string;
  initialName?: string;
  maxLength: number;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

/** Окно с одним полем: название группы, спейса или заметки. Закрывается до удаления из разметки. */
export function NameDialog({ title, submitLabel, initialName = '', maxLength, onSubmit, onClose }: NameDialogProps) {
  const t = useDictionary();
  const [isOpen, setIsOpen] = useState(true);
  const [name, setName] = useState(initialName);
  const [isInvalid, setIsInvalid] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setIsInvalid(true);
      return;
    }
    if (trimmed !== initialName) onSubmit(trimmed);
    setIsOpen(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen} onOpenChangeComplete={(open) => !open && onClose()}>
      <DialogContent closeLabel={t.settings.close}>
        <DialogHeader>
          <DialogTitle className='pr-8'>{title}</DialogTitle>
        </DialogHeader>
        <form className='flex flex-col gap-4' noValidate onSubmit={submit}>
          <Field
            label={t.common.name}
            value={name}
            maxLength={maxLength}
            autoComplete='off'
            required
            error={isInvalid && !name.trim() ? t.common.nameRequired : null}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type='submit' className='h-10'>
            {submitLabel}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

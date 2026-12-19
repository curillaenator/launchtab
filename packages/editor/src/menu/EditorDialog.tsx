import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@launchtab/ui/components/dialog';
import type { Editor } from '@tiptap/core';
import { useState, type ReactNode } from 'react';
import { useLabels } from '../context';

export interface DialogProps {
  editor: Editor;
  onClose: () => void;
}

interface EditorDialogProps extends DialogProps {
  title: string;
  className?: string;
  children: (close: () => void) => ReactNode;
}

/** Окно редактора. После закрытия курсор возвращается на прежнее место в тексте. */
export function EditorDialog({ editor, title, className, onClose, children }: EditorDialogProps) {
  const labels = useLabels();
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen} onOpenChangeComplete={(open) => !open && onClose()}>
      <DialogContent closeLabel={labels.close} className={className} finalFocus={() => editor.view.dom}>
        <DialogHeader>
          <DialogTitle className='pr-8'>{title}</DialogTitle>
        </DialogHeader>
        {/* Пока окно исчезает, второе нажатие вставило бы то же самое ещё раз */}
        <div className='contents' inert={!isOpen}>
          {children(() => setIsOpen(false))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

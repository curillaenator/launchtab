import { Button } from '@launchtab/ui/components/button';
import { Input } from '@launchtab/ui/components/input';
import { NodeSelection } from '@tiptap/pm/state';
import { useState } from 'react';
import { useLabels } from '../context';
import { EditorDialog, type DialogProps } from './EditorDialog';

/** Описание выделенной картинки или схемы для чтения с экрана. */
export function AltDialog({ editor, onClose }: DialogProps) {
  const labels = useLabels();
  const [position] = useState(() => editor.state.selection.from);
  const [alt, setAlt] = useState(() => {
    const { selection } = editor.state;
    return selection instanceof NodeSelection ? (selection.node.attrs.alt as string) : '';
  });

  return (
    <EditorDialog editor={editor} title={labels.image.alt} onClose={onClose}>
      {(close) => (
        <form
          className='flex flex-col gap-4'
          onSubmit={(event) => {
            event.preventDefault();
            const { state, view } = editor;
            if (state.doc.nodeAt(position)?.type.spec.attrs?.alt)
              view.dispatch(state.tr.setNodeAttribute(position, 'alt', alt.trim()));
            close();
          }}
        >
          <Input
            className='h-10'
            aria-label={labels.image.alt}
            autoComplete='off'
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
          />
          <p className='text-muted-foreground'>{labels.image.altHint}</p>
          <Button type='submit' className='h-10'>
            {labels.link.save}
          </Button>
        </form>
      )}
    </EditorDialog>
  );
}

import { Button } from '@launchtab/ui/components/button';
import { Input } from '@launchtab/ui/components/input';
import { Label } from '@launchtab/ui/components/label';
import { useId, useState } from 'react';
import { useLabels } from '../context';
import { toHref } from '../href';
import { EditorDialog, type DialogProps } from './EditorDialog';

export function LinkDialog({ editor, onClose }: DialogProps) {
  const labels = useLabels().link;
  const id = useId();
  const [initial] = useState(() => ({
    href: (editor.getAttributes('link').href as string | undefined) ?? '',
    hasText: editor.isActive('link') || !editor.state.selection.empty,
  }));
  const [address, setAddress] = useState(initial.href);
  const [text, setText] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);

  function submit(close: () => void) {
    const href = toHref(address);
    if (!href) {
      setIsInvalid(true);
      return;
    }
    const command = editor.chain().focus();
    if (initial.href) command.extendMarkRange('link').setLink({ href }).run();
    else if (initial.hasText) command.setLink({ href }).run();
    else
      command
        .insertContent({
          type: 'text',
          text: text.trim() || address.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    close();
  }

  return (
    <EditorDialog editor={editor} title={initial.href ? labels.edit : labels.add} onClose={onClose}>
      {(close) => (
        <form
          className='flex flex-col gap-4'
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit(close);
          }}
        >
          <div className='flex flex-col gap-2'>
            <Label htmlFor={id}>{labels.address}</Label>
            <Input
              id={id}
              className='h-10'
              type='url'
              autoComplete='off'
              autoCapitalize='none'
              spellCheck={false}
              value={address}
              aria-invalid={isInvalid || undefined}
              aria-describedby={`${id}-note`}
              onChange={(event) => {
                setAddress(event.target.value);
                setIsInvalid(false);
              }}
            />
            <p
              id={`${id}-note`}
              role={isInvalid ? 'alert' : undefined}
              className={isInvalid ? 'text-destructive' : 'text-muted-foreground'}
            >
              {isInvalid ? labels.addressError : labels.addressHint}
            </p>
          </div>
          {!initial.hasText && (
            <div className='flex flex-col gap-2'>
              <Label htmlFor={`${id}-text`}>{labels.text}</Label>
              <Input
                id={`${id}-text`}
                className='h-10'
                autoComplete='off'
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </div>
          )}
          <Button type='submit' className='h-10'>
            {labels.save}
          </Button>
        </form>
      )}
    </EditorDialog>
  );
}

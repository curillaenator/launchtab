import { Button } from '@launchtab/ui/components/button';
import { Input } from '@launchtab/ui/components/input';
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { useContext, useState, useSyncExternalStore } from 'react';
import { SecretBlockContext, type SecretContent, type SecretSession } from './context';
import { SecretText } from './SecretText';

export function SecretBlockView({ node, editor, getPos }: ReactNodeViewProps) {
  const context = useContext(SecretBlockContext);
  if (!context) throw new Error('SecretBlock нужен SecretBlockContext вокруг EditorContent');
  const { vault, labels } = context;

  const session = useSyncExternalStore(vault.subscribe, vault.getSession);
  // Блок показан, только пока открыто то же самое хранилище: после закрытия и нового открытия он снова скрыт
  const [revealedIn, setRevealedIn] = useState<SecretSession | null>(null);
  const isRevealed = session !== null && revealedIn === session;

  const { title, iv, ciphertext } = node.attrs as { title: string } & Partial<SecretContent>;

  function setAttributes(attributes: Record<string, string>, isUndoable: boolean) {
    const position = getPos();
    if (position === undefined || editor.isDestroyed) return;
    const transaction = editor.state.tr;
    for (const [name, value] of Object.entries(attributes)) transaction.setNodeAttribute(position, name, value);
    if (!isUndoable) transaction.setMeta('addToHistory', false);
    editor.view.dispatch(transaction);
  }

  return (
    <NodeViewWrapper
      data-type='secret-block'
      contentEditable={false}
      className='my-2 flex flex-col gap-2 rounded-lg border bg-muted p-3 [&.ProseMirror-selectednode]:ring-3 [&.ProseMirror-selectednode]:ring-ring/50'
    >
      <div className='flex flex-wrap items-center gap-2'>
        {editor.isEditable ? (
          <Input
            className='h-10 min-w-40 flex-1 bg-background font-medium'
            aria-label={labels.title}
            placeholder={labels.title}
            value={title}
            onChange={(event) => setAttributes({ title: event.target.value }, true)}
          />
        ) : (
          <span className='min-w-40 flex-1 font-medium break-words'>{title || labels.title}</span>
        )}
        <Button
          variant='outline'
          className='h-10'
          aria-expanded={isRevealed}
          onClick={async () => setRevealedIn(isRevealed ? null : await vault.requestSession())}
        >
          {isRevealed ? labels.hide : labels.show}
        </Button>
      </div>
      {isRevealed && (
        <>
          <SecretText
            session={session}
            content={iv && ciphertext ? { iv, ciphertext } : null}
            isEditable={editor.isEditable}
            labels={labels}
            // Отмена не должна незаметно возвращать старый секрет
            onChange={(content) => setAttributes({ ...content }, false)}
          />
          {editor.isEditable && <p className='text-sm text-muted-foreground'>{labels.titleHint}</p>}
        </>
      )}
    </NodeViewWrapper>
  );
}

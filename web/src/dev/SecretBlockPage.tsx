import { SecretBlock, SecretBlockContext } from '@launchtab/editor';
import { Button } from '@launchtab/ui/components/button';
import { Document } from '@tiptap/extension-document';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { useMemo } from 'react';
import { useDictionary } from '@/i18n/useDictionary';
import { secretVault } from '@/vault/secretVault';

/** Проверка SecretBlock до появления редактора на этапе 6. Есть только в pnpm dev. */
export default function SecretBlockPage() {
  const labels = useDictionary().secretBlock;
  const context = useMemo(() => ({ vault: secretVault, labels }), [labels]);
  const editor = useEditor({
    extensions: [Document, Paragraph, Text, UndoRedo, SecretBlock],
    content: '<p>Текст до секрета</p>',
    editorProps: { attributes: { class: 'min-h-60 rounded-lg border p-4 outline-none' } },
  });
  const json = useEditorState({ editor, selector: (state) => JSON.stringify(state.editor.getJSON(), null, 2) });

  return (
    <div className='flex flex-col gap-4'>
      <h1 className='text-2xl font-semibold'>SecretBlock</h1>
      <Button className='h-10 self-start' onClick={() => editor.chain().focus('end').insertSecretBlock().run()}>
        Вставить секретный блок
      </Button>
      <SecretBlockContext value={context}>
        <EditorContent editor={editor} />
      </SecretBlockContext>
      <pre className='overflow-x-auto rounded-lg bg-muted p-4 text-xs'>{json}</pre>
    </div>
  );
}

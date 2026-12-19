import { Button } from '@launchtab/ui/components/button';
import { NativeSelect, NativeSelectOption } from '@launchtab/ui/components/native-select';
import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';
import { useLabels } from '../context';
import { lowlight } from './lowlight';

const LANGUAGES = lowlight.listLanguages().toSorted();

export function CodeBlockView({ node, editor, updateAttributes }: ReactNodeViewProps) {
  const labels = useLabels();
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const language = node.attrs.language as string | null;
  const isCopied = copiedText === node.textContent;

  return (
    <NodeViewWrapper data-type='code-block'>
      <div contentEditable={false} className='flex items-center justify-between gap-2 select-none'>
        {editor.isEditable ? (
          <NativeSelect
            aria-label={labels.code.language}
            value={language ?? ''}
            onChange={(event) => updateAttributes({ language: event.target.value || null })}
          >
            <NativeSelectOption value=''>{labels.code.auto}</NativeSelectOption>
            {/* Язык из старой заметки, которого нет в наборе, не должен потеряться */}
            {language && !LANGUAGES.includes(language) && (
              <NativeSelectOption value={language}>{language}</NativeSelectOption>
            )}
            {LANGUAGES.map((name) => (
              <NativeSelectOption key={name} value={name}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : (
          <span className='text-sm text-muted-foreground'>{language}</span>
        )}
        <Button
          variant='ghost'
          className='pointer-coarse:h-10'
          onClick={async () => {
            await navigator.clipboard.writeText(node.textContent);
            setCopiedText(node.textContent);
          }}
        >
          {isCopied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
          {isCopied ? labels.copied : labels.copy}
        </Button>
      </div>
      <pre spellCheck={false}>
        <NodeViewContent<'code'> as='code' />
      </pre>
    </NodeViewWrapper>
  );
}

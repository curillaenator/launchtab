import { Button } from '@launchtab/ui/components/button';
import type { Editor } from '@tiptap/core';
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from '@tiptap/react';
import { ChevronDownIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { useLabels } from '../context';

function getHeadings(editor: Editor) {
  const headings: { level: number; text: string; position: number }[] = [];
  editor.state.doc.descendants((node, position) => {
    if (node.type.name === 'heading' && node.textContent.trim())
      headings.push({ level: node.attrs.level, text: node.textContent, position });
    return !node.isTextblock;
  });
  return headings;
}

function scrollToHeading(editor: Editor, index: number) {
  const position = getHeadings(editor)[index]?.position;
  const element = position !== undefined && editor.view.nodeDOM(position);
  if (!(element instanceof HTMLElement)) return;
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: isCalm ? 'auto' : 'smooth', block: 'start' });
}

export function TableOfContentsView({ node, editor, updateAttributes }: ReactNodeViewProps) {
  const labels = useLabels();
  const listId = useId();
  const [isOpen, setIsOpen] = useState(true);
  const headings = useEditorState({
    editor,
    // Без позиций: они меняются при каждом нажатии клавиши, а список нет
    selector: (state) => getHeadings(state.editor).map(({ level, text }) => ({ level, text })),
  });
  const minLevel = Math.min(...headings.map((heading) => heading.level));

  return (
    <NodeViewWrapper data-type='table-of-contents' contentEditable={false}>
      <div className='flex items-center gap-1'>
        <Button
          variant='ghost'
          size='icon'
          className='size-10'
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-label={isOpen ? labels.contents.hide : labels.contents.show}
          onClick={() => setIsOpen(!isOpen)}
        >
          <ChevronDownIcon aria-hidden className={isOpen ? '' : '-rotate-90'} />
        </Button>
        {editor.isEditable ? (
          <input
            className='h-10 min-w-0 flex-1 rounded-md bg-transparent font-semibold outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50'
            aria-label={labels.contents.title}
            placeholder={labels.contents.defaultTitle}
            value={node.attrs.title}
            onChange={(event) => updateAttributes({ title: event.target.value })}
          />
        ) : (
          <span className='font-semibold'>{node.attrs.title || labels.contents.defaultTitle}</span>
        )}
      </div>
      <ul id={listId} hidden={!isOpen}>
        {headings.map(({ level, text }, index) => (
          <li key={index} style={{ paddingInlineStart: `${(level - minLevel) * 1}rem` }}>
            <button type='button' onClick={() => scrollToHeading(editor, index)}>
              {text}
            </button>
          </li>
        ))}
        {headings.length === 0 && <li className='px-2 text-sm text-muted-foreground'>{labels.contents.empty}</li>}
      </ul>
    </NodeViewWrapper>
  );
}

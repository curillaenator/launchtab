import { Toolbar, ToolbarLink } from '@launchtab/ui/components/toolbar';
import { getMarkRange, posToDOMRect, type Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { PencilIcon, UnlinkIcon } from 'lucide-react';
import { useLabels } from '../context';
import { isAllowedHref } from '../href';
import { Floating } from './Floating';
import type { EditorUi } from './insertItems';
import { ToolButton } from './ToolMenu';

/** Ссылка, в которой стоит курсор. */
function getLink({ editor }: { editor: Editor }) {
  const { $from, empty } = editor.state.selection;
  const range = empty ? getMarkRange($from, editor.schema.marks.link!) : undefined;
  return range ? { ...range, href: editor.getAttributes('link').href as string } : null;
}

/** При правке нажатие на ссылку не открывает её, а показывает адрес и действия. */
export function LinkTools({
  editor,
  ui,
  onNavigate,
}: {
  editor: Editor;
  ui: EditorUi;
  onNavigate: (path: string) => void;
}) {
  const labels = useLabels().link;
  const link = useEditorState({ editor, selector: getLink });
  if (!link || !isAllowedHref(link.href)) return null;
  const { from, to, href } = link;
  const isInternal = href.startsWith('/');

  return (
    <Floating
      getRect={() => (to <= editor.state.doc.content.size ? posToDOMRect(editor.view, from, to) : null)}
      contextElement={editor.view.dom}
      placement='bottom-start'
    >
      <Toolbar aria-label={labels.button} onMouseDown={(event) => event.preventDefault()}>
        <ToolbarLink
          href={href}
          target={isInternal ? undefined : '_blank'}
          rel='noopener noreferrer'
          title={href}
          aria-label={`${labels.open}: ${href}`}
          onClick={(event) => {
            if (!isInternal || event.metaKey || event.ctrlKey) return;
            event.preventDefault();
            onNavigate(href);
          }}
        >
          <span className='max-w-48 truncate'>{href.replace(/^https?:\/\//, '')}</span>
        </ToolbarLink>
        <ToolButton label={labels.change} icon={<PencilIcon />} onClick={() => ui.openDialog('link')} />
        <ToolButton
          label={labels.remove}
          icon={<UnlinkIcon />}
          onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}
        />
      </Toolbar>
    </Floating>
  );
}

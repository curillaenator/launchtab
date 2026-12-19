import {
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@launchtab/ui/components/dropdown-menu';
import { Toolbar, ToolbarSeparator } from '@launchtab/ui/components/toolbar';
import type { Command, Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  CornerLeftUpIcon,
  ExpandIcon,
  ExternalLinkIcon,
  FileTextIcon,
  PaintBucketIcon,
  PencilIcon,
  PlusIcon,
  StretchHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState, type ReactNode, type Ref } from 'react';
import { CALLOUT_ICONS } from '../blocks/calloutIcons';
import { addColumn, MAX_COLUMNS, moveColumn, removeColumn, setWideColumn } from '../blocks/columns';
import { notePath } from '../blocks/noteLink';
import { CALLOUT_KINDS, CELL_FILLS, type CalloutKind, type CellFill } from '../colors';
import { useLabels } from '../context';
import { useImage } from '../images/context';
import { IMAGE_WIDTHS } from '../images/widths';
import { Floating } from './Floating';
import type { EditorUi } from './insertItems';
import { ToolButton, ToolMenu } from './ToolMenu';

interface ToolsProps {
  editor: Editor;
  node: Node;
  position: number;
  ui: EditorUi;
  onNavigate: (path: string) => void;
}

const TOOLS: Record<string, ((props: ToolsProps) => ReactNode) | null> = {
  callout: CalloutTools,
  image: ImageTools,
  diagram: DiagramTools,
  columns: ColumnsTools,
  noteLink: NoteLinkTools,
  table: TableTools,
  codeBlock: null,
  secretBlock: null,
  tableOfContents: null,
};

interface ActiveBlock {
  node: Node;
  position: number;
}

/** Блоки с инструментами вокруг курсора, от ближнего к внешнему. */
function getActive({ editor }: { editor: Editor }) {
  const { selection } = editor.state;
  const { $from } = selection;
  const blocks: ActiveBlock[] = [];
  if (selection instanceof NodeSelection) blocks.push({ node: selection.node, position: selection.from });
  for (let depth = $from.depth; depth > 0; depth -= 1)
    blocks.push({ node: $from.node(depth), position: $from.before(depth) });
  return { selection, blocks: blocks.filter(({ node }) => node.type.name in TOOLS) };
}

type Active = ReturnType<typeof getActive>;

/** Выделение тоже важно: от него зависит, какая колонка текущая и можно ли объединить ячейки. */
const isSameActive = (a: Active, b: Active | null) =>
  b !== null &&
  a.selection.eq(b.selection) &&
  a.blocks.length === b.blocks.length &&
  a.blocks.every(({ node }, index) => node === b.blocks[index]!.node);

interface BlockToolsProps extends Pick<ToolsProps, 'editor' | 'ui' | 'onNavigate'> {
  ref?: Ref<HTMLDivElement>;
}

/** Действия с блоком, в котором стоит курсор. Если блоки вложены, можно перейти к внешнему. */
export function BlockTools({ editor, ui, onNavigate, ref }: BlockToolsProps) {
  const labels = useLabels();
  const { blocks } = useEditorState({ editor, selector: getActive, equalityFn: isSameActive });
  const [outer, setOuter] = useState({ anchor: -1, level: 0 });

  const inner = blocks[0];
  if (!inner) return null;
  // Курсор перешёл в другой блок: снова показываются инструменты ближнего
  const level = outer.anchor === inner.position ? outer.level : 0;
  const { node, position } = blocks[level] ?? inner;
  const element = editor.view.nodeDOM(position);
  if (!(element instanceof Element)) return null;

  const Tools = TOOLS[node.type.name];
  return (
    <Floating getRect={() => element.getBoundingClientRect()} contextElement={element} placement='top-start'>
      <Toolbar ref={ref} aria-label={labels.blockTools} onMouseDown={(event) => event.preventDefault()}>
        {blocks.length > 1 && (
          <>
            <ToolButton
              label={labels.outerBlock}
              icon={<CornerLeftUpIcon />}
              onClick={() => setOuter({ anchor: inner.position, level: (level + 1) % blocks.length })}
            />
            <ToolbarSeparator />
          </>
        )}
        {Tools && (
          <>
            <Tools editor={editor} node={node} position={position} ui={ui} onNavigate={onNavigate} />
            <ToolbarSeparator />
          </>
        )}
        <ToolButton
          label={labels.deleteBlock}
          icon={<Trash2Icon />}
          onClick={() =>
            editor
              .chain()
              .focus()
              .deleteRange({ from: position, to: position + node.nodeSize })
              .run()
          }
        />
      </Toolbar>
    </Floating>
  );
}

function ImageTools({ editor, node, position, ui }: ToolsProps) {
  const labels = useLabels().image;
  const { imageId, width } = node.attrs;
  const isReady = useImage(imageId).status === 'ready' || !imageId;

  return (
    <>
      <ToolMenu
        editor={editor}
        label={`${labels.width}: ${width}%`}
        hasText
        icon={<ChevronDownIcon className='order-1' />}
      >
        <DropdownMenuRadioGroup
          aria-label={labels.width}
          value={width}
          onValueChange={(value: number) => editor.view.dispatch(keepSelected(editor, position, 'width', value))}
        >
          {IMAGE_WIDTHS.map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              {value}%
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </ToolMenu>
      <PictureTools ui={ui} isReady={isReady} />
    </>
  );
}

function DiagramTools({ node, ui }: ToolsProps) {
  const labels = useLabels().image;
  const isReady = useImage(node.attrs.imageId).status === 'ready';

  return (
    <>
      <ToolButton
        label={labels.editDiagram}
        hasText
        icon={<PencilIcon />}
        isDisabled={!isReady}
        onClick={() => ui.openDialog('diagram')}
      />
      <PictureTools ui={ui} isReady={isReady} />
    </>
  );
}

function PictureTools({ ui, isReady }: Pick<ToolsProps, 'ui'> & { isReady: boolean }) {
  const labels = useLabels().image;

  return (
    <>
      <ToolButton label={labels.alt} hasText onClick={() => ui.openDialog('alt')} />
      <ToolButton
        label={labels.open}
        icon={<ExpandIcon />}
        isDisabled={!isReady}
        onClick={() => ui.openDialog('lightbox')}
      />
    </>
  );
}

/** Смена атрибута снимает выделение с блока, и его инструменты исчезли бы. */
function keepSelected(editor: Editor, position: number, name: string, value: unknown) {
  const transaction = editor.state.tr.setNodeAttribute(position, name, value);
  return transaction.setSelection(NodeSelection.create(transaction.doc, position));
}

function CalloutTools({ editor, node, position }: ToolsProps) {
  const labels = useLabels();
  const setKind: (kind: CalloutKind) => Command =
    (kind) =>
    ({ tr }) => {
      tr.setNodeAttribute(position, 'kind', kind);
      return true;
    };

  return CALLOUT_KINDS.map((kind) => {
    const Icon = CALLOUT_ICONS[kind];
    return (
      <ToolButton
        key={kind}
        label={labels.calloutKinds[kind]}
        icon={<Icon />}
        isActive={node.attrs.kind === kind}
        onClick={() => editor.chain().focus().command(setKind(kind)).run()}
      />
    );
  });
}

function ColumnsTools({ editor, node, position }: ToolsProps) {
  const labels = useLabels().columns;
  const { $from } = editor.state.selection;
  const depth = Array.from({ length: $from.depth }, (_, i) => i + 1).find((item) => $from.before(item) === position);
  const index = depth === undefined ? 0 : $from.index(depth);
  const run = (command: Command) => editor.chain().focus().command(command).run();

  return (
    <>
      <ToolButton
        label={labels.moveLeft}
        icon={<ArrowLeftIcon />}
        isDisabled={index === 0}
        onClick={() => run(moveColumn(position, index, index - 1))}
      />
      <ToolButton
        label={labels.moveRight}
        icon={<ArrowRightIcon />}
        isDisabled={index === node.childCount - 1}
        onClick={() => run(moveColumn(position, index, index + 1))}
      />
      <ToolButton
        label={labels.wide}
        icon={<StretchHorizontalIcon />}
        isActive={node.attrs.wide === index + 1}
        isDisabled={node.childCount === 1}
        onClick={() => run(setWideColumn(position, node.attrs.wide === index + 1 ? null : index + 1))}
      />
      <ToolButton
        label={labels.add}
        icon={<PlusIcon />}
        isDisabled={node.childCount === MAX_COLUMNS}
        onClick={() => run(addColumn(position, index))}
      />
      <ToolButton
        label={labels.delete}
        hasText
        isDisabled={node.childCount === 1}
        onClick={() => run(removeColumn(position, index))}
      />
    </>
  );
}

function NoteLinkTools({ node, position, editor, ui, onNavigate }: ToolsProps) {
  const labels = useLabels();

  return (
    <>
      <ToolButton
        label={labels.link.open}
        hasText
        icon={<ExternalLinkIcon />}
        onClick={() => onNavigate(notePath(node.attrs.noteId))}
      />
      <ToolButton
        label={labels.noteLink.change}
        icon={<FileTextIcon />}
        onClick={() => {
          // Окно заменит выделенную ссылку
          editor.commands.setNodeSelection(position);
          ui.openDialog('noteLink');
        }}
      />
    </>
  );
}

function TableTools({ editor }: ToolsProps) {
  const labels = useLabels().table;
  const command = () => editor.chain().focus();
  const can = editor.can();
  const cell = { ...editor.getAttributes('tableCell'), ...editor.getAttributes('tableHeader') };

  return (
    <>
      <ToolMenu editor={editor} label={labels.row} hasText icon={<ChevronDownIcon className='order-1' />}>
        <DropdownMenuItem onClick={() => command().addRowBefore().run()}>{labels.rowAbove}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => command().addRowAfter().run()}>{labels.rowBelow}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => command().toggleHeaderRow().run()}>{labels.headerRow}</DropdownMenuItem>
        <DropdownMenuItem variant='destructive' onClick={() => command().deleteRow().run()}>
          {labels.deleteRow}
        </DropdownMenuItem>
      </ToolMenu>
      <ToolMenu editor={editor} label={labels.column} hasText icon={<ChevronDownIcon className='order-1' />}>
        <DropdownMenuItem onClick={() => command().addColumnBefore().run()}>{labels.columnLeft}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => command().addColumnAfter().run()}>{labels.columnRight}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => command().toggleHeaderColumn().run()}>{labels.headerColumn}</DropdownMenuItem>
        <DropdownMenuItem variant='destructive' onClick={() => command().deleteColumn().run()}>
          {labels.deleteColumn}
        </DropdownMenuItem>
      </ToolMenu>
      <ToolMenu editor={editor} label={labels.cells} hasText icon={<ChevronDownIcon className='order-1' />}>
        <DropdownMenuItem disabled={!can.mergeCells()} onClick={() => command().mergeCells().run()}>
          {labels.merge}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!can.splitCell()} onClick={() => command().splitCell().run()}>
          {labels.split}
        </DropdownMenuItem>
      </ToolMenu>
      <ToolMenu editor={editor} label={labels.fill} icon={<PaintBucketIcon />}>
        <DropdownMenuRadioGroup
          aria-label={labels.fill}
          value={cell.fill ?? ''}
          onValueChange={(fill: CellFill | '') =>
            command()
              .setCellAttribute('fill', fill || null)
              .run()
          }
        >
          <DropdownMenuRadioItem value='' closeOnClick>
            <span className='size-4 rounded-sm border' />
            {labels.noFill}
          </DropdownMenuRadioItem>
          {CELL_FILLS.map((fill) => (
            <DropdownMenuRadioItem key={fill} value={fill} closeOnClick>
              <span className='size-4 rounded-sm border' style={{ background: `var(--fill-${fill})` }} />
              {labels.fills[fill]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </ToolMenu>
    </>
  );
}

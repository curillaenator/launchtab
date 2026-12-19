import {
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@launchtab/ui/components/dropdown-menu';
import { Toolbar as ToolbarRoot, ToolbarSeparator } from '@launchtab/ui/components/toolbar';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BaselineIcon,
  BoldIcon,
  ChevronDownIcon,
  CodeIcon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  PlusIcon,
  Redo2Icon,
  StrikethroughIcon,
  UnderlineIcon,
  Undo2Icon,
} from 'lucide-react';
import type { Ref } from 'react';
import { TEXT_COLORS, type TextColor } from '../colors';
import { useLabels } from '../context';
import { INSERT_ITEMS, type EditorUi } from './insertItems';
import { ToolButton, ToolMenu } from './ToolMenu';

const ALIGNMENTS = {
  left: AlignLeftIcon,
  center: AlignCenterIcon,
  right: AlignRightIcon,
  justify: AlignJustifyIcon,
};
type Alignment = keyof typeof ALIGNMENTS;
const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

const getState = ({ editor }: { editor: Editor }) => ({
  canUndo: editor.can().undo(),
  canRedo: editor.can().redo(),
  headingLevel: (editor.isActive('heading') ? editor.getAttributes('heading').level : 0) as number,
  isBold: editor.isActive('bold'),
  isItalic: editor.isActive('italic'),
  isUnderline: editor.isActive('underline'),
  isStrike: editor.isActive('strike'),
  isCode: editor.isActive('code'),
  isLink: editor.isActive('link'),
  isBulletList: editor.isActive('bulletList'),
  isOrderedList: editor.isActive('orderedList'),
  isTaskList: editor.isActive('taskList'),
  color: (editor.getAttributes('textStyle').color ?? '') as TextColor | '',
  align: (Object.keys(ALIGNMENTS) as Alignment[]).find((textAlign) => editor.isActive({ textAlign })) ?? 'left',
});

/** Постоянная панель: над текстом, а на телефоне внизу экрана над клавиатурой. */
export function Toolbar({ editor, ui, ref }: { editor: Editor; ui: EditorUi; ref?: Ref<HTMLDivElement> }) {
  const labels = useLabels();
  const state = useEditorState({ editor, selector: getState });
  const command = () => editor.chain().focus();
  const AlignIcon = ALIGNMENTS[state.align];

  return (
    <ToolbarRoot
      ref={ref}
      aria-label={labels.toolbar}
      className='z-10 overflow-x-auto bg-background p-1 max-md:fixed max-md:inset-x-0 max-md:bottom-(--keyboard-inset,0px) max-md:border-t max-md:pb-[max(0.25rem,calc(env(safe-area-inset-bottom)-var(--keyboard-inset,0px)))] md:sticky md:top-16 md:flex-wrap md:border-b'
      // Кнопка не забирает фокус, иначе на телефоне закроется клавиатура
      onMouseDown={(event) => event.preventDefault()}
    >
      <ToolButton
        label={labels.undo}
        icon={<Undo2Icon />}
        isDisabled={!state.canUndo}
        onClick={() => command().undo().run()}
      />
      <ToolButton
        label={labels.redo}
        icon={<Redo2Icon />}
        isDisabled={!state.canRedo}
        onClick={() => command().redo().run()}
      />
      <ToolbarSeparator />
      <ToolMenu editor={editor} label={labels.insert} hasText icon={<PlusIcon />}>
        {INSERT_ITEMS.map((item) => (
          <DropdownMenuItem key={item.id} onClick={() => item.run(editor, ui)}>
            <item.Icon aria-hidden />
            {labels.insertItems[item.id]}
          </DropdownMenuItem>
        ))}
      </ToolMenu>
      <ToolbarSeparator />

      <ToolMenu
        editor={editor}
        label={state.headingLevel ? labels.heading(state.headingLevel) : labels.paragraph}
        hasText
        icon={<ChevronDownIcon className='order-1' />}
      >
        <DropdownMenuRadioGroup
          aria-label={labels.textType}
          value={state.headingLevel}
          onValueChange={(level) => {
            const heading = HEADING_LEVELS.find((item) => item === level);
            // Без этого выравнивание теряется, когда выделено несколько абзацев
            const attributes = state.align === 'left' ? {} : { textAlign: state.align };
            if (heading)
              command()
                .setNode('heading', { level: heading, ...attributes })
                .run();
            else command().setNode('paragraph', attributes).run();
          }}
        >
          {[0, ...HEADING_LEVELS].map((level) => (
            <DropdownMenuRadioItem key={level} value={level} closeOnClick>
              {level ? labels.heading(level) : labels.paragraph}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </ToolMenu>
      <ToolbarSeparator />

      <ToolButton
        label={labels.bold}
        icon={<BoldIcon />}
        isActive={state.isBold}
        onClick={() => command().toggleBold().run()}
      />
      <ToolButton
        label={labels.italic}
        icon={<ItalicIcon />}
        isActive={state.isItalic}
        onClick={() => command().toggleItalic().run()}
      />
      <ToolButton
        label={labels.underline}
        icon={<UnderlineIcon />}
        isActive={state.isUnderline}
        onClick={() => command().toggleUnderline().run()}
      />
      <ToolButton
        label={labels.strike}
        icon={<StrikethroughIcon />}
        isActive={state.isStrike}
        onClick={() => command().toggleStrike().run()}
      />
      <ToolButton
        label={labels.inlineCode}
        icon={<CodeIcon />}
        isActive={state.isCode}
        onClick={() => command().toggleCode().run()}
      />
      <ToolMenu editor={editor} label={labels.color} icon={<BaselineIcon data-tone={state.color || undefined} />}>
        <DropdownMenuRadioGroup
          aria-label={labels.color}
          value={state.color}
          onValueChange={(color: TextColor | '') =>
            command()
              .setTextColor(color || null)
              .run()
          }
        >
          <DropdownMenuRadioItem value='' closeOnClick>
            {labels.defaultColor}
          </DropdownMenuRadioItem>
          {TEXT_COLORS.map((color) => (
            <DropdownMenuRadioItem key={color} value={color} closeOnClick>
              <BaselineIcon aria-hidden data-tone={color} />
              {labels.colors[color]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </ToolMenu>
      <ToolButton
        label={labels.link.button}
        icon={<LinkIcon />}
        isActive={state.isLink}
        onClick={() => ui.openDialog('link')}
      />
      <ToolbarSeparator />

      <ToolButton
        label={labels.bulletList}
        icon={<ListIcon />}
        isActive={state.isBulletList}
        onClick={() => command().toggleBulletList().run()}
      />
      <ToolButton
        label={labels.orderedList}
        icon={<ListOrderedIcon />}
        isActive={state.isOrderedList}
        onClick={() => command().toggleOrderedList().run()}
      />
      <ToolButton
        label={labels.taskList}
        icon={<ListChecksIcon />}
        isActive={state.isTaskList}
        onClick={() => command().toggleTaskList().run()}
      />
      <ToolMenu editor={editor} label={labels.align} icon={<AlignIcon />}>
        <DropdownMenuRadioGroup
          aria-label={labels.align}
          value={state.align}
          onValueChange={(align: Alignment) => {
            if (align === 'left') command().unsetTextAlign().run();
            else command().setTextAlign(align).run();
          }}
        >
          {Object.entries(ALIGNMENTS).map(([align, Icon]) => (
            <DropdownMenuRadioItem key={align} value={align} closeOnClick>
              <Icon aria-hidden />
              {labels.alignments[align as Alignment]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </ToolMenu>
    </ToolbarRoot>
  );
}

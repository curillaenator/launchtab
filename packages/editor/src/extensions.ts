import { Extension } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TextAlign } from '@tiptap/extension-text-align';
import { StarterKit } from '@tiptap/starter-kit';
import { Callout } from './blocks/callout';
import { CodeBlock } from './blocks/codeBlock';
import { Column, Columns } from './blocks/columns';
import { NoteLink } from './blocks/noteLink';
import { tableExtensions } from './blocks/table';
import { TableOfContents } from './blocks/tableOfContents';
import { Diagram, Image } from './images/nodes';
import type { EditorLabels } from './labels';
import { NoteTextLink } from './link';
import type { EditorUi } from './menu/insertItems';
import { SlashMenu } from './menu/slashMenu';
import { SecretBlock } from './secretBlock/SecretBlock';
import { SelectBeforeDelete } from './selectBeforeDelete';
import { TextColorMark } from './textColor';

/** Узлы и метки документа. Их состав описывает schemaVersion, см. docs/specs/007-editor.md */
export const createExtensions = (labels: EditorLabels, ui: EditorUi) => [
  StarterKit.configure({ link: false, codeBlock: false, dropcursor: { color: 'var(--primary)', width: 2 } }),
  NoteTextLink,
  TextColorMark,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  TaskList,
  TaskItem.configure({
    nested: true,
    a11y: { checkboxLabel: (node) => labels.taskDone(node.firstChild?.textContent ?? '') },
  }),
  CodeBlock,
  ...tableExtensions,
  Columns,
  Column,
  Callout,
  TableOfContents,
  NoteLink,
  Image,
  Diagram,
  SecretBlock,
  SelectBeforeDelete,
  SlashMenu.configure({ ui }),
  Extension.create({
    name: 'linkShortcut',
    addKeyboardShortcuts: () => ({
      'Mod-k': () => {
        ui.openDialog('link');
        return true;
      },
    }),
  }),
];

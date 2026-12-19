import type { Editor } from '@tiptap/core';
import {
  ClipboardListIcon,
  CodeIcon,
  Columns2Icon,
  FileTextIcon,
  InfoIcon,
  KeyRoundIcon,
  ListTreeIcon,
  MinusIcon,
  SmileIcon,
  TableIcon,
  TextQuoteIcon,
  type LucideIcon,
} from 'lucide-react';
import { insertColumns } from '../blocks/columns';
import { insertBlock } from '../insertBlock';
import { EDITOR_LABELS } from '../labels';

export type DialogName = 'link' | 'noteLink' | 'emoji';

/** Действия, которым нужно окно: их выполняет NoteEditor. */
export interface EditorUi {
  openDialog: (name: DialogName) => void;
}

export type InsertId =
  | 'table'
  | 'columns'
  | 'callout'
  | 'code'
  | 'quote'
  | 'divider'
  | 'tasks'
  | 'contents'
  | 'noteLink'
  | 'secret'
  | 'emoji';

export interface InsertItem {
  id: InsertId;
  Icon: LucideIcon;
  /** Другие слова, по которым блок находится в меню «/». */
  keywords: string;
  run: (editor: Editor, ui: EditorUi) => void;
}

/** Один список для кнопки «Вставить» и меню «/». */
export const INSERT_ITEMS: InsertItem[] = [
  {
    id: 'table',
    Icon: TableIcon,
    keywords: 'table grid',
    run: (editor) =>
      editor
        .chain()
        .focus()
        .command(
          insertBlock(({ nodes }) => {
            const row = (type: 'tableHeader' | 'tableCell') =>
              nodes.tableRow!.create(
                null,
                Array.from({ length: 3 }, () => nodes[type]!.createAndFill()!),
              );
            return nodes.table!.create(null, [row('tableHeader'), row('tableCell'), row('tableCell')]);
          }),
        )
        .run(),
  },
  {
    id: 'columns',
    Icon: Columns2Icon,
    keywords: 'layout grid сетка',
    run: (editor) => editor.chain().focus().command(insertColumns(2)).run(),
  },
  {
    id: 'callout',
    Icon: InfoIcon,
    keywords: 'info warning note инфо сведения внимание предупреждение',
    run: (editor) => editor.chain().focus().wrapIn('callout').run(),
  },
  {
    id: 'code',
    Icon: CodeIcon,
    keywords: 'code snippet',
    run: (editor) => editor.chain().focus().setCodeBlock().run(),
  },
  {
    id: 'quote',
    Icon: TextQuoteIcon,
    keywords: 'blockquote',
    run: (editor) => editor.chain().focus().setBlockquote().run(),
  },
  {
    id: 'divider',
    Icon: MinusIcon,
    keywords: 'line separator линия черта',
    run: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'tasks',
    Icon: ClipboardListIcon,
    keywords: 'todo checkbox checklist чеклист дела',
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'contents',
    Icon: ListTreeIcon,
    keywords: 'toc содержание',
    run: (editor) =>
      editor
        .chain()
        .focus()
        .command(insertBlock(({ nodes }) => nodes.tableOfContents!.create()))
        .run(),
  },
  {
    id: 'noteLink',
    Icon: FileTextIcon,
    keywords: 'page страница',
    run: (_editor, ui) => ui.openDialog('noteLink'),
  },
  {
    id: 'secret',
    Icon: KeyRoundIcon,
    keywords: 'password key пароль ключ секрет',
    run: (editor) => editor.chain().focus().insertSecretBlock().run(),
  },
  {
    id: 'emoji',
    Icon: SmileIcon,
    keywords: 'smile смайл смайлик',
    run: (_editor, ui) => ui.openDialog('emoji'),
  },
];

/** Ищет по названиям на обоих языках: раскладку не придётся переключать. */
export function findInsertItems(query: string): InsertItem[] {
  const search = query.trim().toLowerCase();
  return INSERT_ITEMS.filter(({ id, keywords }) =>
    `${EDITOR_LABELS.ru.insertItems[id]} ${EDITOR_LABELS.en.insertItems[id]} ${keywords}`
      .toLowerCase()
      .includes(search),
  );
}

import { mergeAttributes, Node, type Command } from '@tiptap/core';
import { Fragment, type Node as DocumentNode } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { insertBlock } from '../insertBlock';

export const MAX_COLUMNS = 3;

/** Колонки: от 1 до 3, одна может быть шире остальных. На узком экране идут друг под другом. */
export const Columns = Node.create({
  name: 'columns',
  group: 'block',
  content: `column{1,${MAX_COLUMNS}}`,
  isolating: true,

  addAttributes() {
    return {
      /** Номер широкой колонки, считая с 1. */
      wide: {
        default: null,
        validate: 'number|null',
        parseHTML: (element) => Number(element.getAttribute('data-wide')) || null,
        renderHTML: ({ wide }) => (wide ? { 'data-wide': wide } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="columns"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-type': 'columns' }, HTMLAttributes), 0];
  },
});

export const Column = Node.create({
  name: 'column',
  content: 'block+',
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-type="column"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-type': 'column' }, HTMLAttributes), 0];
  },
});

export const insertColumns = (count: number) =>
  insertBlock(({ nodes }) => {
    const columns = Array.from({ length: count }, () => nodes.column!.createAndFill()!);
    return nodes.columns!.create(null, columns);
  });

/** Колонки заменяются целиком: так номер широкой и порядок меняются одним шагом отмены. */
function replaceColumns(
  position: number,
  change: (
    columns: DocumentNode[],
    wide: number | null,
  ) => { columns: DocumentNode[]; wide: number | null; cursor: number },
): Command {
  return ({ tr, dispatch }) => {
    const node = tr.doc.nodeAt(position);
    if (node?.type.name !== 'columns') return false;
    if (!dispatch) return true;

    const { columns, wide, cursor } = change([...node.children], node.attrs.wide);
    tr.replaceWith(position, position + node.nodeSize, node.type.create({ wide }, Fragment.from(columns)));
    const before = columns.slice(0, cursor).reduce((size, column) => size + column.nodeSize, 0);
    tr.setSelection(TextSelection.near(tr.doc.resolve(position + before + 2)));
    return true;
  };
}

/** Индексы колонок считаются с 0, номер широкой с 1. */
export const addColumn = (position: number, index: number) =>
  replaceColumns(position, (columns, wide) => ({
    columns: columns.toSpliced(index + 1, 0, columns[0]!.type.createAndFill()!),
    wide: wide && wide > index + 1 ? wide + 1 : wide,
    cursor: index + 1,
  }));

export const removeColumn = (position: number, index: number) =>
  replaceColumns(position, (columns, wide) => ({
    columns: columns.toSpliced(index, 1),
    wide: wide === index + 1 ? null : wide && wide > index + 1 ? wide - 1 : wide,
    cursor: Math.max(0, index - 1),
  }));

export const moveColumn = (position: number, index: number, target: number) =>
  replaceColumns(position, (columns, wide) => ({
    columns: columns.toSpliced(index, 1).toSpliced(target, 0, columns[index]!),
    wide: wide === index + 1 ? target + 1 : wide === target + 1 ? index + 1 : wide,
    cursor: target,
  }));

export const setWideColumn =
  (position: number, wide: number | null): Command =>
  ({ tr }) => {
    tr.setNodeAttribute(position, 'wide', wide);
    return true;
  };

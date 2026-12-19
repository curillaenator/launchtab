import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { CELL_FILLS, oneOf, pick } from '../colors';

const fill = {
  default: null,
  validate: oneOf(CELL_FILLS, true),
  parseHTML: (element: HTMLElement) => pick(CELL_FILLS, element.getAttribute('data-fill')),
  renderHTML: ({ fill }: Record<string, unknown>) => (fill ? { 'data-fill': fill } : {}),
};

/** Таблица с изменяемой шириной столбцов и заливкой ячеек. Широкая прокручивается внутри себя. */
export const tableExtensions = [
  Table.configure({ resizable: true, renderWrapper: true, cellMinWidth: 80 }),
  TableRow,
  TableCell.extend({
    addAttributes() {
      return { ...this.parent?.(), fill };
    },
  }),
  TableHeader.extend({
    addAttributes() {
      return { ...this.parent?.(), fill };
    },
  }),
];

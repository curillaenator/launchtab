import { Extension, type Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';

/** Блоки, которые легко удалить случайно: вместе с ними пропало бы много содержимого. */
const PROTECTED = ['columns', 'tableOfContents', 'image', 'diagram', 'secretBlock'];

function selectNeighbor({ state, view }: Editor, direction: -1 | 1): boolean {
  const { empty, $from } = state.selection;
  if (!empty || !$from.parent.isTextblock) return false;
  if ($from.parentOffset !== (direction < 0 ? 0 : $from.parent.content.size)) return false;

  // Поднимается, пока курсор стоит на самом краю, но не выходит из ячейки или колонки
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const container = $from.node(depth - 1);
    const index = $from.index(depth - 1) + direction;
    const neighbor = container.maybeChild(index);
    if (neighbor) {
      if (!PROTECTED.includes(neighbor.type.name)) return false;
      const position = direction < 0 ? $from.before(depth) - neighbor.nodeSize : $from.after(depth);
      view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, position)).scrollIntoView());
      return true;
    }
    if (container.type.spec.isolating) return false;
  }
  return false;
}

/** Backspace и Delete рядом с такими блоками сначала выделяют их и только вторым нажатием удаляют. */
export const SelectBeforeDelete = Extension.create({
  name: 'selectBeforeDelete',
  priority: 1000,

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => selectNeighbor(editor, -1),
      Delete: ({ editor }) => selectNeighbor(editor, 1),
    };
  },
});

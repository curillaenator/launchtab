import type { Command } from '@tiptap/core';
import { Fragment, type Node } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

/**
 * Вставляет блок вместо пустого абзаца или рядом с текущим текстом. Курсор попадает внутрь блока,
 * а если писать в нём негде, в абзац после него.
 */
export const insertBlock =
  (createNode: (schema: Node['type']['schema']) => Node | null): Command =>
  ({ tr, dispatch, state }) => {
    const node = createNode(state.schema);
    const { paragraph } = state.schema.nodes;
    if (!node || !paragraph) return false;

    const { $from } = tr.selection;
    const isEmptyParagraph = $from.parent.type === paragraph && $from.parent.content.size === 0;
    const container = isEmptyParagraph ? $from.node(-1) : null;
    const index = isEmptyParagraph ? $from.index(-1) : 0;
    const isReplacing = container?.canReplaceWith(index, index + 1, node.type) ?? false;
    if (!dispatch) return true;

    const start = isReplacing ? $from.before() : tr.selection.from;
    if (isReplacing) tr.replaceWith($from.before(), $from.after(), node);
    else tr.replaceSelectionWith(node);

    let position = -1;
    tr.doc.nodesBetween(
      Math.max(0, start - 1),
      Math.min(tr.doc.content.size, start + node.nodeSize + 2),
      (item, pos) => {
        if (position < 0 && pos >= start - 1 && item.type === node.type) position = pos;
        return position < 0;
      },
    );
    if (position < 0) return true;

    if (node.isAtom) {
      position += node.nodeSize;
      const next = tr.doc.resolve(position);
      if (!next.nodeAfter?.isTextblock) tr.insert(position, Fragment.from(paragraph.create()));
    }
    tr.setSelection(TextSelection.near(tr.doc.resolve(position))).scrollIntoView();
    return true;
  };

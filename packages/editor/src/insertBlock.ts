import type { Command } from '@tiptap/core';
import type { Node, NodeType, ResolvedPos, Schema } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

/**
 * Вставляет блок вместо пустого абзаца или рядом с текущим текстом. Курсор попадает внутрь блока,
 * а если писать в нём негде, в абзац после него. at: другое место вместо курсора.
 */
export const insertBlock =
  (createNode: (schema: Schema) => Node | null, at?: number): Command =>
  ({ tr, dispatch, state }) => {
    const node = createNode(state.schema);
    const { paragraph } = state.schema.nodes;
    if (!node || !paragraph) return false;
    if (!dispatch) return true;

    const { selection } = tr;
    const target = at ?? (selection instanceof TextSelection ? null : selection.to);
    const $target = target === null ? selection.$from : tr.doc.resolve(Math.min(target, tr.doc.content.size));
    let start = $target.pos;

    if (!$target.parent.isTextblock) {
      // Выделен целый блок: новый встаёт после него, а не вместо
      tr.insert(start, node);
    } else if (isEmptyParagraph($target, paragraph) && canReplaceParagraph($target, node)) {
      start = $target.before();
      tr.replaceWith(start, $target.after(), node);
    } else {
      if (target !== null) tr.setSelection(TextSelection.create(tr.doc, start));
      tr.replaceSelectionWith(node);
    }

    // В начале абзаца блок встаёт перед ним, то есть на позицию раньше курсора
    const first = $target.parent.isTextblock && $target.parentOffset === 0 ? start - 1 : start;
    let position = -1;
    const end = Math.min(tr.doc.content.size, start + node.nodeSize + 2);
    tr.doc.nodesBetween(Math.max(0, first), end, (item, pos) => {
      if (position < 0 && pos >= first && item.type === node.type) position = pos;
      return position < 0;
    });
    if (position < 0) return true;

    if (node.isAtom) {
      position += node.nodeSize;
      if (!tr.doc.resolve(position).nodeAfter?.isTextblock) tr.insert(position, paragraph.create());
    }
    tr.setSelection(TextSelection.near(tr.doc.resolve(position))).scrollIntoView();
    return true;
  };

const isEmptyParagraph = ({ parent }: ResolvedPos, paragraph: NodeType) =>
  parent.type === paragraph && parent.content.size === 0;

const canReplaceParagraph = ($position: ResolvedPos, node: Node) =>
  $position.node(-1).canReplaceWith($position.index(-1), $position.index(-1) + 1, node.type);

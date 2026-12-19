import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { CALLOUT_KINDS, oneOf, pick } from '../colors';
import { CalloutView } from './CalloutView';

/** Блок-подсказка четырёх видов. */
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: 'info',
        validate: oneOf(CALLOUT_KINDS),
        parseHTML: (element) => pick(CALLOUT_KINDS, element.getAttribute('data-kind')) ?? 'info',
        renderHTML: ({ kind }) => ({ 'data-kind': kind }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-type': 'callout' }, HTMLAttributes), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

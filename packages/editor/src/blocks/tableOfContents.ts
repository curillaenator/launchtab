import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { TableOfContentsView } from './TableOfContentsView';

/** Оглавление. В документе хранится только название, список собирается из заголовков. */
export const TableOfContents = Node.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      title: {
        default: '',
        validate: 'string',
        parseHTML: (element) => element.getAttribute('data-title') ?? '',
        renderHTML: ({ title }) => ({ 'data-title': title }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="table-of-contents"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-type': 'table-of-contents' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(TableOfContentsView);
  },
});

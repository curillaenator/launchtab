import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { insertBlock } from '../insertBlock';
import { SecretBlockView } from './SecretBlockView';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    secretBlock: {
      insertSecretBlock: () => ReturnType;
    };
  }
}

const textAttribute = (name: string) => ({
  default: null as string | null,
  parseHTML: (element: HTMLElement) => element.getAttribute(name),
  renderHTML: (attributes: Record<string, unknown>) => {
    const key = name.replace('data-', '');
    return attributes[key] ? { [name]: attributes[key] } : {};
  },
});

/**
 * Блок с секретом. В документе есть только заголовок, версия, IV и шифротекст, поэтому HTML, буфер обмена,
 * история отмены и автосохранение исходного текста не содержат. См. docs/specs/003-secret-block.md
 */
export const SecretBlock = Node.create({
  // То же имя в PRIVATE_NODE_TYPES пакета firebase: публикация убирает эти узлы
  name: 'secretBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      version: {
        default: 1,
        parseHTML: (element) => Number(element.getAttribute('data-version')) || 1,
        renderHTML: ({ version }) => ({ 'data-version': version }),
      },
      title: { ...textAttribute('data-title'), default: '' },
      iv: textAttribute('data-iv'),
      ciphertext: textAttribute('data-ciphertext'),
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="secret-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-type': 'secret-block' }, HTMLAttributes)];
  },

  renderText({ node }) {
    return node.attrs.title ?? '';
  },

  addNodeView() {
    return ReactNodeViewRenderer(SecretBlockView);
  },

  addCommands() {
    return {
      insertSecretBlock:
        () =>
        ({ commands }) =>
          commands.command(insertBlock(({ nodes }) => nodes[this.name]!.create())),
    };
  },
});

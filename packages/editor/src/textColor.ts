import { Mark } from '@tiptap/core';
import { oneOf, pick, TEXT_COLORS, type TextColor } from './colors';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    textColor: {
      /** null возвращает обычный цвет. */
      setTextColor: (color: TextColor | null) => ReturnType;
    };
  }
}

/** Цвет текста. Чужие цвета и шрифты при вставке не подходят под разметку и отбрасываются. */
export const TextColorMark = Mark.create({
  name: 'textStyle',

  addAttributes() {
    return {
      color: {
        default: null,
        validate: oneOf(TEXT_COLORS),
        parseHTML: (element) => pick(TEXT_COLORS, element.getAttribute('data-color')),
        renderHTML: ({ color }) => ({ 'data-color': color }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-color]',
        getAttrs: (element) => (pick(TEXT_COLORS, element.getAttribute('data-color')) ? null : false),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0];
  },

  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) =>
          color ? commands.setMark(this.name, { color }) : commands.unsetMark(this.name),
    };
  },
});

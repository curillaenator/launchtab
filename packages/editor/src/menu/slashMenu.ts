import { Extension } from '@tiptap/core';
import { ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from '@tiptap/suggestion';
import { findInsertItems, type EditorUi, type InsertItem } from './insertItems';
import { SlashList, type SlashListHandle } from './SlashList';

/** Меню вставки по символу «/» в начале строки или после пробела. */
export const SlashMenu = Extension.create<{ ui: EditorUi }>({
  name: 'slashMenu',

  addOptions() {
    return { ui: { openDialog: () => {}, pickImages: () => {} } };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion<InsertItem, InsertItem>({
        editor: this.editor,
        char: '/',
        items: ({ query }) => findInsertItems(query),
        allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
        command: ({ editor, range, props: item }) => {
          editor.chain().focus().deleteRange(range).run();
          item.run(editor, this.options.ui);
        },
        render: () => {
          let list: ReactRenderer<SlashListHandle, SuggestionProps<InsertItem, InsertItem>> | null = null;
          let unmount: (() => void) | undefined;
          return {
            onStart: (props) => {
              list = new ReactRenderer(SlashList, { props, editor: props.editor });
              list.element.classList.add('z-30');
              unmount = props.mount(list.element);
            },
            onUpdate: (props) => list?.updateProps(props),
            onKeyDown: ({ event }: SuggestionKeyDownProps) => list?.ref?.onKeyDown(event) ?? false,
            onExit: () => {
              unmount?.();
              list?.destroy();
              list = null;
            },
          };
        },
      }),
    ];
  },
});

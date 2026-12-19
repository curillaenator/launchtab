import { mergeAttributes, Node } from '@tiptap/core';

export const notePath = (noteId: string) => `/notes/${noteId}`;

/** Ссылка на заметку отдельной строкой. Текст внутри: сначала название заметки, дальше его можно менять. */
export const NoteLink = Node.create({
  name: 'noteLink',
  group: 'block',
  content: 'inline*',
  defining: true,

  addAttributes() {
    return {
      noteId: {
        default: null,
        validate: 'string',
        parseHTML: (element) => element.getAttribute('data-note-id'),
        renderHTML: ({ noteId }) => ({ 'data-note-id': noteId }),
      },
    };
  },

  parseHTML() {
    // Раньше обычной ссылки: иначе блок превратится в абзац
    return [{ tag: 'a[data-type="note-link"][data-note-id]', priority: 100 }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const href = notePath(encodeURIComponent(node.attrs.noteId));
    return ['a', mergeAttributes({ 'data-type': 'note-link', href }, HTMLAttributes), 0];
  },
});

import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { IMAGE_WIDTHS } from './widths';
import { DiagramView, ImageView } from './views';

/** Адрес чужой картинки. Данные внутри адреса не принимаются: документ вырос бы до предела базы. */
export const isExternalImage = (src: unknown): src is string => typeof src === 'string' && /^https?:\/\//i.test(src);

const imageId = {
  default: null,
  validate: 'string|null',
  parseHTML: (element: HTMLElement) => element.getAttribute('data-image-id'),
  renderHTML: ({ imageId }: Record<string, unknown>) => (imageId ? { 'data-image-id': imageId } : {}),
};

/** Описание для чтения с экрана. */
const alt = {
  default: '',
  validate: 'string',
  parseHTML: (element: HTMLElement) => element.getAttribute('alt') ?? '',
  renderHTML: ({ alt }: Record<string, unknown>) => (alt ? { alt } : {}),
};

/** Картинка: либо файл из базы, либо адрес на чужом сайте. Видна целиком. */
export const Image = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      imageId,
      src: {
        default: null,
        validate: (src: unknown) => {
          if (src !== null && !isExternalImage(src)) throw new RangeError('Недопустимый адрес картинки');
        },
        parseHTML: (element) => {
          const src = element.getAttribute('src');
          return isExternalImage(src) ? src : null;
        },
        renderHTML: ({ src }) => (src ? { src } : {}),
      },
      /** Доля ширины колонки в процентах. */
      width: {
        default: 100,
        validate: (width: unknown) => {
          if (!IMAGE_WIDTHS.some((item) => item === width)) throw new RangeError('Недопустимая ширина картинки');
        },
        parseHTML: (element) =>
          IMAGE_WIDTHS.find((width) => String(width) === element.getAttribute('data-width')) ?? 100,
        renderHTML: ({ width }) => ({ 'data-width': width }),
      },
      alt,
    };
  },

  parseHTML() {
    return [
      {
        tag: 'img:not([data-type="diagram"])',
        getAttrs: (element) =>
          element.hasAttribute('data-image-id') || isExternalImage(element.getAttribute('src')) ? null : false,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', HTMLAttributes];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

/** Схема draw.io: PNG, внутри которого лежит её исходник. */
export const Diagram = Node.create({
  name: 'diagram',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      imageId,
      alt,
    };
  },

  parseHTML() {
    return [{ tag: 'img[data-type="diagram"][data-image-id]', priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes({ 'data-type': 'diagram' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DiagramView);
  },
});

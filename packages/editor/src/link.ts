import { mergeAttributes } from '@tiptap/core';
import { Link } from '@tiptap/extension-link';
import { isAllowedHref } from './href';

/** Ссылка TipTap, в документе от неё остаётся только адрес. */
export const NoteTextLink = Link.extend({
  addAttributes() {
    return { href: { default: null, validate: validateHref } };
  },

  parseHTML() {
    return [{ tag: 'a[href]', getAttrs: (element) => isAllowedHref(element.getAttribute('href')) && null }];
  },

  renderHTML({ HTMLAttributes: { href, ...attributes } }) {
    if (!isAllowedHref(href)) return ['a', attributes, 0];
    const isInternal = href.startsWith('/');
    return [
      'a',
      mergeAttributes(
        attributes,
        { href },
        isInternal ? {} : { target: '_blank', rel: 'noopener noreferrer nofollow' },
      ),
      0,
    ];
  },
}).configure({
  openOnClick: false,
  defaultProtocol: 'https',
  // Сюда приходят и адреса без схемы, набранные в тексте: схему к ним добавит сама ссылка
  isAllowedUri: (url) => isAllowedHref(url) || isAllowedHref(`https://${url}`) === !/^[^/]*:/.test(url),
});

function validateHref(href: unknown) {
  if (!isAllowedHref(href)) throw new RangeError('Недопустимый адрес ссылки');
}

import { expect, test } from 'vitest';
import { isAllowedHref, toHref } from './href';

test.each([
  ['example.com', 'https://example.com'],
  [' http://example.com/a?b#c ', 'http://example.com/a?b#c'],
  ['localhost:3000/a', 'https://localhost:3000/a'],
  ['mail@example.com', 'mailto:mail@example.com'],
  ['tel:+79990000000', 'tel:+79990000000'],
  ['/notes/abc', '/notes/abc'],
])('%s становится адресом', (input, href) => {
  expect(toHref(input)).toBe(href);
});

test.each([
  '',
  'просто слова',
  'слово',
  'javascript:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,x',
  '//evil.com',
])('«%s» не подходит', (input) => {
  expect(toHref(input)).toBeNull();
  expect(isAllowedHref(input)).toBe(false);
});

test.each([' javascript:alert(1)', 'JaVaScRiPt:alert(1)', '\u0001javascript:alert(1)', '/\\evil.com', null, 42])(
  'опасный адрес %s отклоняется',
  (href) => {
    expect(isAllowedHref(href)).toBe(false);
  },
);

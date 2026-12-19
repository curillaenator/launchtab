import { expect, test } from 'vitest';
import { getDomain, getPublicDomain, parseAddress } from './address';

test.each([
  ['github.com', 'https://github.com'],
  ['  github.com/a?b=1#c  ', 'https://github.com/a?b=1#c'],
  ['http://example.com', 'http://example.com'],
  ['HTTPS://example.com', 'HTTPS://example.com'],
  ['localhost:3000/app', 'https://localhost:3000/app'],
  ['192.168.0.1:8080', 'https://192.168.0.1:8080'],
  ['пример.рф', 'https://пример.рф'],
  ['/notes/abc123', '/notes/abc123'],
])('%s сохраняется как %s', (input, address) => {
  expect(parseAddress(input)).toBe(address);
});

test.each([
  '',
  '   ',
  'javascript:alert(1)',
  ' JavaScript:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,1',
  'file:///etc/passwd',
  'два слова',
  'https://',
  '/settings',
  '/notes/',
  `example.com/${'a'.repeat(9000)}`,
])('%j отклоняется', (input) => {
  expect(parseAddress(input)).toBeNull();
});

test('домен берётся без www, у внутренней ссылки его нет', () => {
  expect(getDomain('https://www.github.com/a')).toBe('github.com');
  expect(getDomain('/notes/abc')).toBeNull();
});

test.each(['http://localhost:3000', 'http://nas', 'http://192.168.0.1', 'http://[::1]/', '/notes/abc'])(
  'для %s внешний сервис не нужен',
  (address) => {
    expect(getPublicDomain(address)).toBeNull();
  },
);

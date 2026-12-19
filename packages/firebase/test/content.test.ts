import { expect, test } from 'vitest';
import { compressContent, decompressContent, withoutPrivateNodes } from '../src/content';

test('сжатие обратимо и уменьшает размер', async () => {
  const content = { type: 'doc', content: [{ type: 'paragraph', text: 'Привет, мир! '.repeat(500) }] };
  const data = await compressContent(content);
  expect(data.byteLength).toBeLessThan(1000);
  expect(await decompressContent(data)).toEqual(content);
});

test('приватные узлы убираются на любой глубине', () => {
  const secret = { type: 'secretBlock', attrs: { title: 'Почта', ciphertext: 'abc' } };
  const content = {
    type: 'doc',
    content: [secret, { type: 'blockquote', content: [secret] }, { type: 'paragraph' }],
  };
  const result = withoutPrivateNodes(content);

  expect(JSON.stringify(result)).not.toMatch(/secretBlock|Почта|abc/);
  expect(result.content?.[1]).toEqual({ type: 'blockquote', content: [{ type: 'paragraph' }] });
  expect(content.content[0]).toBe(secret);
});

import { generateHTML, generateJSON, type JSONContent } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';
import { describe, expect, test } from 'vitest';
import { getNoteSchema, openDocument } from './document';
import { createExtensions } from './extensions';
import { EDITOR_LABELS } from './labels';
import { SCHEMA_VERSION } from './schemaVersion';

const extensions = createExtensions(EDITOR_LABELS.ru, { openDialog: () => {}, pickImages: () => {} });
const text = (value: string, ...marks: NonNullable<JSONContent['marks']>): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length && { marks }),
});
const paragraph = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content });
const doc = (...content: JSONContent[]): JSONContent => ({ type: 'doc', content });
const cell = (type: string, attrs: object = {}) => ({ type, attrs, content: [paragraph(text('ячейка'))] });

const BLOCKS: Record<string, JSONContent> = {
  'абзац с выравниванием': { ...paragraph(text('по центру')), attrs: { textAlign: 'center' } },
  'заголовок 6': { type: 'heading', attrs: { level: 6 }, content: [text('шесть')] },
  'все метки': paragraph(
    ...['bold', 'italic', 'underline', 'strike'].map((type) => text(type, { type })),
    text('код', { type: 'code' }),
    text('цвет', { type: 'textStyle', attrs: { color: 'danger' } }),
    text('сайт', { type: 'link', attrs: { href: 'https://example.com/?a=1&b=2' } }),
    { type: 'hardBreak' },
    text('почта', { type: 'link', attrs: { href: 'mailto:mail@example.com' } }),
  ),
  'маркированный список': {
    type: 'bulletList',
    content: [{ type: 'listItem', content: [paragraph(text('раз')), { type: 'bulletList', content: [item('два')] }] }],
  },
  'нумерованный список': { type: 'orderedList', attrs: { start: 3 }, content: [item('три')] },
  'список задач': {
    type: 'taskList',
    content: [
      { type: 'taskItem', attrs: { checked: true }, content: [paragraph(text('готово'))] },
      { type: 'taskItem', attrs: { checked: false }, content: [paragraph(text('нет'))] },
    ],
  },
  цитата: { type: 'blockquote', content: [paragraph(text('цитата'))] },
  разделитель: { type: 'horizontalRule' },
  код: { type: 'codeBlock', attrs: { language: 'typescript' }, content: [text('const a = 1;\n  a < 2;')] },
  подсказка: { type: 'callout', attrs: { kind: 'error' }, content: [paragraph(text('ошибка'))] },
  таблица: {
    type: 'table',
    content: [
      { type: 'tableRow', content: [cell('tableHeader', { colspan: 2, colwidth: [120, 200] })] },
      { type: 'tableRow', content: [cell('tableCell', { fill: 'success' }), cell('tableCell', { rowspan: 1 })] },
    ],
  },
  колонки: {
    type: 'columns',
    attrs: { wide: 2 },
    content: [
      { type: 'column', content: [paragraph(text('раз'))] },
      { type: 'column', content: [paragraph(text('два'))] },
    ],
  },
  оглавление: { type: 'tableOfContents', attrs: { title: 'Содержание' } },
  'ссылка на заметку': { type: 'noteLink', attrs: { noteId: 'abc' }, content: [text('Другая')] },
  картинка: { type: 'image', attrs: { imageId: 'img1', width: 50, alt: 'Кот' } },
  'картинка с чужого сайта': { type: 'image', attrs: { src: 'https://example.com/a.png' } },
  схема: { type: 'diagram', attrs: { imageId: 'img2', alt: 'План' } },
  секрет: { type: 'secretBlock', attrs: { version: 1, title: 'Почта', iv: 'aXY=', ciphertext: 'dGV4dA==' } },
};

function item(value: string): JSONContent {
  return { type: 'listItem', content: [paragraph(text(value))] };
}
/** Документ со всеми атрибутами, как его запишет редактор. */
const complete = (content: JSONContent): JSONContent => Node.fromJSON(getNoteSchema(), content).toJSON();

describe.each(Object.entries(BLOCKS))('%s', (_name, block) => {
  const content = complete(doc(block));

  test('открывается без изменений', () => {
    expect(openDocument(content, SCHEMA_VERSION)).toEqual({ content, isSupported: true });
  });

  test('переживает копирование через HTML', () => {
    expect(generateJSON(generateHTML(content, extensions), extensions)).toEqual(content);
  });
});

/** Блок рядом с текстом, чтобы проверка нашла его. */
const spread = (block: JSONContent): JSONContent => ({
  type: 'callout',
  content: [paragraph(text('внутри')), block],
});

describe('документ, который нельзя сохранять', () => {
  const known = paragraph(text('Знакомый текст'));

  test('записан новой версией', () => {
    const content = complete(doc(known));
    expect(openDocument(content, SCHEMA_VERSION + 1)).toEqual({ content, isSupported: false });
  });

  test.each<[string, JSONContent]>([
    ['незнакомый узел', { type: 'formula', attrs: { tex: 'x' } }],
    ['незнакомый узел с текстом', { type: 'spoiler', content: [paragraph(text('внутри'))] }],
    ['незнакомая метка', paragraph(text('внутри', { type: 'highlight' }))],
    ['незнакомый атрибут', { ...paragraph(text('внутри')), attrs: { indent: 2 } }],
    ['незнакомый атрибут метки', paragraph(text('внутри', { type: 'bold', attrs: { weight: 900 } }))],
    ['незнакомый цвет', paragraph(text('внутри', { type: 'textStyle', attrs: { color: 'pink' } }))],
    ['незнакомый вид подсказки', { type: 'callout', attrs: { kind: 'tip' }, content: [paragraph(text('внутри'))] }],
    ['опасная ссылка', paragraph(text('внутри', { type: 'link', attrs: { href: 'javascript:alert(1)' } }))],
    ['картинка внутри адреса', spread({ type: 'image', attrs: { src: 'data:image/png;base64,AAAA' } })],
    ['незнакомая ширина', spread({ type: 'image', attrs: { imageId: 'a', width: 33 } })],
    ['узел не на своём месте', { type: 'column', content: [paragraph(text('внутри'))] }],
  ])('%s', (name, block) => {
    const { content, isSupported } = openDocument(doc(known, block), SCHEMA_VERSION);
    expect(isSupported).toBe(false);
    // То, что понятно, всё равно видно
    const html = generateHTML(content, extensions);
    expect(html).toContain('Знакомый текст');
    if (name !== 'незнакомый узел') expect(html).toContain('внутри');
    expect(html).not.toContain('javascript:');
    expect(() => Node.fromJSON(getNoteSchema(), content).check()).not.toThrow();
  });
});

test('вставка из других программ теряет шрифты и цвета, но не начертания и ссылки', () => {
  const html = `
    <h2 style="font-family: Arial">Заголовок</h2>
    <p style="color: red; font-size: 30px"><span style="color: #ff0000"><b>жирный</b></span>
    <a href="https://example.com" style="color: blue">ссылка</a> <a href="javascript:alert(1)">ловушка</a></p>
    <script>alert(1)</script>`;
  const json = JSON.stringify(generateJSON(html, extensions));
  expect(json).toContain('"type":"bold"');
  expect(json).toContain('"href":"https://example.com"');
  expect(json).toContain('ловушка');
  expect(json).not.toMatch(/javascript|Arial|#ff0000|red|30px|textStyle|alert/);
});

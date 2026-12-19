import { Node } from '@tiptap/pm/model';
import type { JSONContent } from '@tiptap/core';
import { compressToBase64 } from 'lz-string';
import { describe, expect, test } from 'vitest';
import { getNoteSchema, openDocument } from '../document';
import { SCHEMA_VERSION } from '../schemaVersion';
import { compareWithLegacy, convertLegacyNote, readLegacyBody, type ConvertedNote } from '.';

const bytes = (...values: number[]) => btoa(String.fromCharCode(...values));
/** Заголовки файлов с размером 3×2. Сами картинки здесь не нужны. */
const PNG = bytes(
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  0,
  0,
  0,
  13,
  73,
  72,
  68,
  82,
  0,
  0,
  0,
  3,
  0,
  0,
  0,
  2,
  9,
  9,
  9,
);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0, 0xff, 0xd9);

const text = (value: string, ...marks: NonNullable<JSONContent['marks']>): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 && { marks }),
});
const paragraph = (...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  attrs: { textAlign: 'justify' },
  ...(content.length > 0 && { content }),
});
const doc = (...content: JSONContent[]): JSONContent => ({ type: 'doc', content });
const color = (value: string | null) => ({ type: 'textStyle', attrs: { color: value } });

function convert(legacy: JSONContent): ConvertedNote {
  let id = 0;
  return convertLegacyNote(legacy, () => `file${(id += 1)}`);
}
/** Только нужное: атрибуты со значением null и выравнивание по умолчанию убраны. */
const block = (legacy: JSONContent) => convert(doc(legacy)).content.content![0]!;

/** По одному примеру на каждый из 25 старых узлов, все метки и все атрибуты. */
const NOTE = doc(
  { type: 'heading', attrs: { textAlign: 'center', level: 2, id: 'h-1' }, content: [text('Заголовок')] },
  paragraph(
    ...['bold', 'italic', 'underline', 'strike', 'code'].map((type) => text(type, { type })),
    { type: 'hardBreak' },
    text('сайт', {
      type: 'link',
      attrs: { href: 'https://example.com/?a=1', target: '_blank', rel: 'noopener', class: null },
    }),
    text('цвет', color('hsl(4, 100%, 57.5%)'), { type: 'bold' }),
    { type: 'emoji', attrs: { shortName: ':smile:' } },
  ),
  { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph(text('раз'))] }] },
  {
    type: 'orderedList',
    attrs: { start: 3, type: null },
    content: [{ type: 'listItem', content: [paragraph(text('три'))] }],
  },
  {
    type: 'taskList',
    attrs: { textAlign: 'justify' },
    content: [
      { type: 'taskItem', attrs: { checked: true }, content: [paragraph(text('готово')), paragraph(text('ещё'))] },
      { type: 'taskItem', attrs: { checked: false }, content: [paragraph()] },
    ],
  },
  { type: 'blockquote', content: [paragraph(text('цитата'))] },
  { type: 'horizontalRule' },
  { type: 'codeBlock', attrs: { language: 'bash' }, content: [text('a\n  b')] },
  { type: 'info', attrs: { infoType: 'warn' }, content: [paragraph(text('внимание'))] },
  {
    type: 'blocksGrid',
    attrs: { blocksCount: 2, fatBlockIdx: 1, timestamp: 5, blocksGridId: 'g' },
    content: ['лево', 'право'].map((value) => ({
      type: 'column',
      attrs: { blocksGridId: 'g' },
      content: [paragraph(text(value))],
    })),
  },
  { type: 'tableOfContent', attrs: { title: 'Table of content', minLevel: 1, maxLevel: 6, timestamp: 7 } },
  { type: 'routeLink', attrs: { to: '/notes/abc' }, content: [text('Другая')] },
  {
    type: 'table',
    attrs: { columnWidths: [100, 200.4, 300], filters: [], sort: null, summaryRow: {}, calcColumn: null, style: null },
    content: [
      {
        type: 'tableRow',
        content: [cell('tableHeader', 'a', { rowspan: 2 }), cell('tableHeader', 'b', { colspan: 2 })],
      },
      { type: 'tableRow', content: [cell('tableCell', 'c', {}, 'succes'), cell('tableCell', 'd')] },
    ],
  },
  { type: 'image', attrs: { src: `data:image/jpeg;base64,${JPEG}`, scale: 1.5, pos: [10, 0], height: 300 } },
  { type: 'image', attrs: { src: 'https://example.com/a.png', scale: 1, pos: [0, 0], height: 512 } },
  { type: 'drawio', attrs: { xmlpng: `data:image/png;base64,${PNG}` } },
);

function cell(type: string, value: string, attrs: object = {}, fill?: string): JSONContent {
  const own = type === 'tableHeader' ? 'var(--theme-backgrounds-light)' : 'transparent';
  const backgroundColor = fill ? `var(--theme-backgrounds-${fill})` : own;
  return {
    type,
    attrs: { colspan: 1, rowspan: 1, colwidth: null, backgroundColor, ...attrs },
    content: [paragraph(text(value))],
  };
}

test('пример содержит все 25 старых узлов', () => {
  const types = new Set<string>();
  const walk = (node: JSONContent) => (types.add(node.type!), node.content?.forEach(walk));
  walk(NOTE);
  expect(types.size).toBe(25);
});

test('заметка целиком: без замечаний, без расхождений, открывается и сохраняется как есть', () => {
  const converted = convert(NOTE);
  expect(converted.problems).toEqual([]);
  expect(compareWithLegacy(NOTE, converted)).toEqual([]);
  expect(openDocument(converted.content, SCHEMA_VERSION)).toEqual({ content: converted.content, isSupported: true });
  // Редактор не допишет ничего сам, поэтому первое открытие не создаст лишнюю правку
  expect(Node.fromJSON(getNoteSchema(), converted.content).toJSON()).toEqual(converted.content);
  expect(converted.content).toMatchSnapshot();
});

test('файлы переходят байт в байт, размер читается из файла', () => {
  const { images } = convert(NOTE);
  expect(images.map(({ id, file }) => [id, file.mimeType, file.width, file.height])).toEqual([
    ['file1', 'image/jpeg', 3, 2],
    ['file2', 'image/png', 3, 2],
  ]);
  expect(images.map(({ file }) => btoa(String.fromCharCode(...file.data)))).toEqual([JPEG, PNG]);
});

test('тело распаковывается', () => {
  expect(readLegacyBody(compressToBase64(JSON.stringify(NOTE)))).toEqual(NOTE);
});

describe('правила', () => {
  test.each([
    ['hsl(4, 100%, 57.5%)', 'danger'],
    ['rgb(255, 53, 38)', 'danger'],
    ['hsl(94, 92%, 38.75%)', 'success'],
    ['hsl(86, 81%, 37.125%)', 'success'],
    ['rgb(105, 171, 18)', 'success'],
    ['hsl(18, 100%, 63.5%)', 'warning'],
    ['var(--theme-neutral-300)', 'muted'],
    ['var(--theme-primary-300)', 'accent'],
  ])('цвет %s становится %s', (value, name) => {
    expect(block(paragraph(text('а', color(value)))).content).toEqual([
      text('а', { type: 'textStyle', attrs: { color: name } }),
    ]);
  });

  test.each(['inherit', '#FFFFFF', null, 'rgb(0, 0, 0)', 'rgb(42, 49, 55)', 'rgb(193, 199, 208)'])(
    'цвет %s убирается',
    (value) => {
      const legacy = doc(paragraph(text('а', color(value))));
      expect(convert(legacy).problems).toEqual([]);
      expect(convert(legacy).content.content![0]!.content).toEqual([text('а')]);
    },
  );

  test('выравнивание списка задач переходит к его абзацам', () => {
    const list = block({
      type: 'taskList',
      attrs: { textAlign: 'right' },
      content: [{ type: 'taskItem', attrs: { checked: true }, content: [paragraph(text('а'))] }],
    });
    expect(list.content![0]!.content![0]!.attrs).toEqual({ textAlign: 'right' });
  });

  test('ссылка на раздел сайта становится абзацем со ссылкой', () => {
    const legacy = doc({ type: 'routeLink', attrs: { to: '/bookmarks' }, content: [text('Закладки')] });
    const converted = convert(legacy);
    expect(converted.content.content).toEqual([
      {
        type: 'paragraph',
        attrs: { textAlign: null },
        content: [text('Закладки', { type: 'link', attrs: { href: '/bookmarks' } })],
      },
    ]);
    expect(compareWithLegacy(legacy, converted)).toEqual([]);
  });

  test('пустые схема и картинка удаляются, колонка без них не остаётся пустой', () => {
    const empty = [
      { type: 'drawio', attrs: { xmlpng: null } },
      { type: 'image', attrs: { src: null } },
    ];
    const converted = convert(doc(paragraph(text('а')), ...empty));
    expect(converted).toMatchObject({ problems: [], images: [], content: { content: [{ type: 'paragraph' }] } });
    const grid = block({ type: 'blocksGrid', content: [{ type: 'column', content: empty }] });
    expect(grid.content![0]!.content).toEqual([{ type: 'paragraph', attrs: { textAlign: null } }]);
  });

  test('эмодзи сливается с соседним текстом', () => {
    const emoji = { type: 'emoji', attrs: { shortName: ':red_star:' } };
    expect(block(paragraph(text('а '), emoji, text(' б'), text('в', { type: 'bold' }))).content).toEqual([
      text('а 💥 б'),
      text('в', { type: 'bold' }),
    ]);
  });

  test('цвет ячейки, испорченный копированием, читается', () => {
    const backgroundColor = { backgroundColor: 'var(--theme-backgrounds-info)' };
    const row = { type: 'tableRow', content: [cell('tableCell', 'а', { backgroundColor })] };
    expect(block({ type: 'table', content: [row] }).content![0]!.content![0]!.attrs).toMatchObject({ fill: 'info' });
  });

  test.each([
    ['#FFF0B3', 'warning'],
    ['[object Object]', null],
  ])('заливка %s становится %s', (backgroundColor, fill) => {
    const row = { type: 'tableRow', content: [cell('tableCell', 'а', { backgroundColor: { backgroundColor } })] };
    const legacy = doc({ type: 'table', content: [row] });
    expect(convert(legacy).problems).toEqual([]);
    expect(block(legacy.content![0]!).content![0]!.content![0]!.attrs).toMatchObject({ fill });
  });

  test('пустой документ', () => {
    expect(convert({ type: 'doc' }).content).toEqual(doc({ type: 'paragraph', attrs: { textAlign: null } }));
  });
});

describe('о непонятном сообщает, текст сохраняет, содержимое в отчёт не попадает', () => {
  const secret = 'ТАЙНА';
  test.each<[string, JSONContent, string]>([
    ['узел с текстом', { type: 'spoiler', content: [text(secret)] }, 'узел spoiler'],
    ['узел с блоками', { type: 'details', content: [paragraph(text(secret))] }, 'узел details'],
    ['строчный узел', paragraph(text(secret), { type: 'mention', attrs: { id: secret } }), 'узел mention'],
    ['метка', paragraph(text(secret, { type: 'highlight', attrs: { color: 'red' } })), 'метка highlight'],
    ['атрибут', { ...paragraph(text(secret)), attrs: { indent: secret } }, 'атрибут paragraph.indent'],
    ['атрибут метки', paragraph(text(secret, { type: 'bold', attrs: { weight: 9 } })), 'атрибут bold.weight'],
    ['цвет', paragraph(text(secret, color('hsl(300, 50%, 50%)'))), 'цвет текста hsl(300, 50%, 50%)'],
    ['эмодзи', paragraph(text(secret), { type: 'emoji', attrs: { shortName: ':нет такого:' } }), 'имя эмодзи'],
    ['опасная ссылка', paragraph(text(secret, { type: 'link', attrs: { href: 'javascript:1' } })), 'адрес ссылки'],
    ['вид подсказки', { type: 'info', attrs: { infoType: 'tip' }, content: [paragraph(text(secret))] }, 'вид info'],
    [
      'заливка',
      {
        type: 'table',
        content: [{ type: 'tableRow', content: [cell('tableCell', secret, { backgroundColor: 'red' })] }],
      },
      'заливка ячейки',
    ],
    [
      'уровни оглавления',
      { type: 'tableOfContent', attrs: { title: secret, minLevel: 2, maxLevel: 6 } },
      'уровни tableOfContent',
    ],
  ])('%s', (_name, legacy, problem) => {
    const converted = convert(doc(legacy));
    expect(converted.problems).toEqual([problem]);
    expect(JSON.stringify(converted.content)).toContain(secret);
    expect(JSON.stringify(converted.problems)).not.toContain(secret);
    expect(openDocument(converted.content, SCHEMA_VERSION).isSupported).toBe(true);
  });

  test.each([
    ['image', { src: 'data:image/jpeg;base64,AAAA' }, 'файл image'],
    ['image', { src: 'data:image/bmp;base64,AAAA' }, 'файл image'],
    ['drawio', { xmlpng: 'data:image/svg+xml;base64,AAAA' }, 'файл drawio'],
    ['image', { src: `data:image/png;base64,${PNG}${'A'.repeat(1_400_000)}` }, 'размер image'],
  ])('%s с негодным файлом', (type, attrs, problem) => {
    const legacy = doc(paragraph(text('а')), { type, attrs });
    const converted = convert(legacy);
    expect(converted.problems).toEqual([problem]);
    expect(compareWithLegacy(legacy, converted)).not.toEqual([]);
  });
});

describe('сверка замечает потерю', () => {
  const spoil = (change: (converted: ConvertedNote) => void) => {
    const converted = structuredClone(convert(NOTE));
    change(converted);
    return compareWithLegacy(NOTE, converted);
  };

  test.each<[string, (converted: ConvertedNote) => void, RegExp]>([
    ['текста', ({ content }) => (content.content![0]!.content![0]!.text = 'Заголово'), /^текст/],
    ['блока', ({ content }) => void content.content!.splice(6, 1), /^horizontalRule: было 1, стало 0/],
    ['адреса', ({ content }) => (content.content![1]!.content![6]!.marks = []), /^ссылки/],
    ['байта', ({ images }) => (images[0]!.file.data[5] = 99), /^файлы/],
  ])('%s', (_name, change, message) => {
    expect(spoil(change)).toEqual([expect.stringMatching(message)]);
  });
});

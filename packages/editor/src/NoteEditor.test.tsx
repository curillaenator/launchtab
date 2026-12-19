import type { JSONContent } from '@tiptap/core';
import type { TiptapEditorHTMLElement } from '@tiptap/react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { NoteEditor, type ImageFile, type ImageState, type NoteEditorProps, type NoteImages } from '.';
import { ImageError } from './images/compress';
import { EDITOR_LABELS } from './labels';
import { INSERT_ITEMS, type InsertId } from './menu/insertItems';
import { SCHEMA_VERSION } from './schemaVersion';

const labels = EDITOR_LABELS.ru;
const paragraph = (text?: string): JSONContent => ({
  type: 'paragraph',
  ...(text && { content: [{ type: 'text', text }] }),
});
const doc = (...content: JSONContent[]): JSONContent => ({ type: 'doc', content });
const vault = { getSession: () => null, subscribe: () => () => {}, requestSession: async () => null };

/** Картинки в памяти: photo и scheme уже есть, foreign лежит в другой заметке. */
let images: NoteImages;
const added = vi.fn<(file: ImageFile) => void>();
const file = (): ImageFile => ({ mimeType: 'image/png', data: new Uint8Array([1, 2]), width: 800, height: 600 });
function createImages(): NoteImages {
  const ready = (): ImageState => ({ status: 'ready', url: 'blob:photo', file: file() });
  const states = new Map<string, ImageState>([
    ['photo', ready()],
    ['scheme', ready()],
    ['foreign', { status: 'copied', imageId: 'own' }],
    ['own', ready()],
    ['slow', { status: 'loading' }],
  ]);
  const missing: ImageState = { status: 'missing' };
  return {
    get: (id) => states.get(id) ?? missing,
    subscribe: () => () => {},
    request: () => {},
    add: (value) => {
      added(value);
      states.set('new', ready());
      return 'new';
    },
  };
}

const onChange = vi.fn<NonNullable<NoteEditorProps['onChange']>>();
const onNavigate = vi.fn();

beforeEach(() => {
  onChange.mockReset();
  added.mockReset();
  images = createImages();
  onNavigate.mockReset();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

function setup(content: JSONContent = doc(paragraph()), props: Partial<NoteEditorProps> = {}) {
  const view = render(
    <NoteEditor
      content={content}
      schemaVersion={SCHEMA_VERSION}
      isEditable
      language='ru'
      vault={vault}
      images={images}
      notes={[
        { id: 'n1', title: 'Рецепты' },
        { id: 'n2', title: '' },
      ]}
      onNavigate={onNavigate}
      onChange={onChange}
      {...props}
    />,
  );
  return { ...view, user: userEvent.setup() };
}

const surface = () => screen.getByRole<TiptapEditorHTMLElement>('textbox', { name: labels.text, hidden: true });
const editor = () => surface().editor!;
const json = () => editor().getJSON().content as JSONContent[];
const types = () => json().map(({ type }) => type);
/** Набор текста по одной букве: так срабатывают сокращения и меню «/». */
function type(text: string) {
  act(() => {
    const { view } = editor();
    for (const char of text) {
      const { from, to } = view.state.selection;
      const insert = () => view.state.tr.insertText(char, from, to);
      if (!view.someProp('handleTextInput', (handle) => handle(view, from, to, char, insert))) view.dispatch(insert());
    }
  });
}
const press = (key: string, options: KeyboardEventInit = {}) =>
  act(() => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
    surface().dispatchEvent(event);
  });
const focus = (position: 'start' | 'end' | number = 'end') =>
  act(() => {
    // jsdom не даёт фокус элементу только за contenteditable
    surface().tabIndex = 0;
    surface().focus();
    editor().commands.setTextSelection(
      position === 'start' ? 1 : position === 'end' ? editor().state.doc.content.size - 1 : position,
    );
  });
/** Позиция сразу после текста. */
const after = (text: string) => {
  let position = 0;
  editor().state.doc.descendants((node, pos) => {
    if (node.text === text) position = pos + node.nodeSize;
  });
  return position;
};
const tool = (name: string) => screen.findByRole('button', { name });
const option = (name: string) => screen.findByRole('menuitem', { name });

/** Что должно появиться в документе после вставки. */
const INSERTED: Partial<Record<InsertId, string>> = {
  table: 'table',
  columns: 'columns',
  callout: 'callout',
  code: 'codeBlock',
  quote: 'blockquote',
  divider: 'horizontalRule',
  tasks: 'taskList',
  contents: 'tableOfContents',
  secret: 'secretBlock',
};
const DIRECT_ITEMS = INSERT_ITEMS.filter(({ id }) => INSERTED[id]);

describe.each(DIRECT_ITEMS.map(({ id }) => [labels.insertItems[id], INSERTED[id]!]))('%s', (name, nodeType) => {
  test('вставляется из панели, отмена убирает, повтор возвращает', async () => {
    const { user } = setup();
    focus();
    await user.click(await tool(labels.insert));
    await user.click(await option(name));
    expect(types()[0]).toBe(nodeType);

    await user.click(await tool(labels.undo));
    expect(types()).not.toContain(nodeType);
    await user.click(await tool(labels.redo));
    expect(types()[0]).toBe(nodeType);
  });

  test('вставляется через «/» посреди текста и не стирает его', async () => {
    setup(doc(paragraph('до')));
    focus();
    type(` /${name.split(/[ -]/)[0]!.toLowerCase()}`);
    // «Блок» и «Список» находят несколько пунктов
    const items = await screen.findAllByRole('option');
    for (let i = items.findIndex((item) => item.textContent === name); i > 0; i -= 1) press('ArrowDown');
    press('Enter');
    await waitFor(() => expect(JSON.stringify(json())).toContain(`"${nodeType}"`));
    expect(editor().getText()).toContain('до');
    expect(editor().getText()).not.toContain('/');
  });
});

describe('меню «/»', () => {
  test('ищет по названиям на обоих языках и закрывается по Escape', async () => {
    setup();
    focus();
    type('/colu');
    expect(await screen.findByRole('option', { name: 'Колонки' })).toHaveAttribute('aria-selected', 'true');
    press('Escape');
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(editor().getText()).toBe('/colu');
  });

  test('не открывается внутри слова и кода', () => {
    setup(doc({ type: 'codeBlock', content: [{ type: 'text', text: 'a ' }] }, paragraph('и')));
    focus();
    type('/или');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    focus(3);
    type('/');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  test('сообщает, что ничего не нашлось', async () => {
    setup();
    focus();
    type('/ёёё');
    expect(await screen.findByText(labels.nothingFound)).toBeInTheDocument();
  });
});

test.each([
  ['# ', 'heading'],
  ['###### ', 'heading'],
  ['- ', 'bulletList'],
  ['1. ', 'orderedList'],
  ['[ ] ', 'taskList'],
  ['> ', 'blockquote'],
  ['``` ', 'codeBlock'],
])('сокращение «%s» создаёт %s', (shortcut, nodeType) => {
  setup();
  focus();
  type(shortcut);
  expect(types()[0]).toBe(nodeType);
});

test('сокращение **жирный**', () => {
  setup();
  focus();
  type('**жирный**');
  expect(json()[0]!.content).toEqual([{ type: 'text', text: 'жирный', marks: [{ type: 'bold' }] }]);
});

test('панель меняет тип, начертание, цвет и выравнивание', async () => {
  const { user } = setup(doc(paragraph('текст')));
  focus();
  act(() => void editor().commands.selectAll());

  for (const name of [labels.bold, labels.italic, labels.underline, labels.strike]) await user.click(await tool(name));
  expect(await tool(labels.bold)).toHaveAttribute('aria-pressed', 'true');
  await user.click(await tool(labels.color));
  await user.click(await screen.findByRole('menuitemradio', { name: 'Красный' }));
  await user.click(await tool(labels.align));
  await user.click(await screen.findByRole('menuitemradio', { name: 'По центру' }));
  await user.click(await tool(labels.paragraph));
  await user.click(await screen.findByRole('menuitemradio', { name: 'Заголовок 3' }));

  expect(json()[0]).toMatchObject({ type: 'heading', attrs: { level: 3, textAlign: 'center' } });
  const marks = json()[0]!.content![0]!.marks!;
  expect(marks.map((mark) => mark.type).toSorted()).toEqual(['bold', 'italic', 'strike', 'textStyle', 'underline']);
  expect(marks).toContainEqual({ type: 'textStyle', attrs: { color: 'danger' } });

  await user.click(await tool(labels.color));
  await user.click(await screen.findByRole('menuitemradio', { name: 'Обычный' }));
  expect(JSON.stringify(json())).not.toContain('textStyle');
});

describe('ссылка', () => {
  test('добавляется по Cmd+K, изменяется и убирается', async () => {
    const { user } = setup();
    focus();
    press('k', { ctrlKey: true });
    const address = await screen.findByLabelText(labels.link.address);
    await user.type(address, 'javascript:alert(1)');
    await user.click(await tool(labels.link.save));
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.link.addressError);

    await user.clear(address);
    await user.type(address, 'example.com');
    await user.type(screen.getByLabelText(labels.link.text), 'Сайт');
    await user.click(await tool(labels.link.save));
    const link = (href: string) => [{ type: 'text', text: 'Сайт', marks: [{ type: 'link', attrs: { href } }] }];
    expect(json()[0]!.content).toEqual(link('https://example.com'));

    focus(3);
    expect(await screen.findByRole('link', { name: `${labels.link.open}: https://example.com` })).toHaveAttribute(
      'target',
      '_blank',
    );
    await user.click(await tool(labels.link.change));
    const current = await screen.findByLabelText(labels.link.address);
    expect(current).toHaveValue('https://example.com');
    await user.clear(current);
    await user.type(current, 'mail@example.com{Enter}');
    expect(json()[0]!.content).toEqual(link('mailto:mail@example.com'));

    focus(3);
    await user.click(await tool(labels.link.remove));
    expect(json()[0]!.content).toEqual([{ type: 'text', text: 'Сайт' }]);
  });

  test('на заметку: выбирается из списка и получает её название', async () => {
    const { user } = setup();
    focus();
    await user.click(await tool(labels.insert));
    await user.click(await option(labels.insertItems.noteLink));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('searchbox'), 'рец');
    expect(within(dialog).queryByRole('button', { name: labels.noteLink.untitled })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Рецепты' }));
    expect(json()[0]).toEqual({
      type: 'noteLink',
      attrs: { noteId: 'n1' },
      content: [{ type: 'text', text: 'Рецепты' }],
    });

    focus(3);
    await user.click(await tool(labels.link.open));
    expect(onNavigate).toHaveBeenCalledWith('/notes/n1');
  });
});

test('эмодзи находится по названию и вставляется обычным символом', async () => {
  const { user } = setup();
  focus();
  await user.click(await tool(labels.insert));
  await user.click(await option(labels.insertItems.emoji));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByRole('searchbox'), 'rocket');
  await user.click(await within(dialog).findByRole('button', { name: 'ракета' }, { timeout: 5000 }));
  expect(json()[0]).toMatchObject(paragraph('🚀'));
});

const table = (...rows: string[][]): JSONContent => ({
  type: 'table',
  content: rows.map((cells) => ({
    type: 'tableRow',
    content: cells.map((text) => ({ type: 'tableCell', content: [paragraph(text)] })),
  })),
});

describe('инструменты блока', () => {
  const cells = () =>
    json()[0]!.content!.map((row) => row.content!.map((cell) => cell.content![0]!.content?.[0]?.text ?? ''));

  test('таблица: строки, столбцы, заголовки и заливка', async () => {
    const { user } = setup(doc(table(['а', 'б']), paragraph()));
    const choose = async (menu: string, item: string) => {
      // jsdom теряет место курсора, когда фокус возвращается из меню
      focus(after('а'));
      await user.click(await tool(menu));
      await user.click(await option(item));
    };
    await choose(labels.table.row, labels.table.rowAbove);
    await choose(labels.table.row, labels.table.rowBelow);
    expect(cells()).toEqual([
      ['', ''],
      ['а', 'б'],
      ['', ''],
    ]);
    await choose(labels.table.column, labels.table.columnLeft);
    await choose(labels.table.column, labels.table.columnRight);
    expect(cells()[1]).toEqual(['', 'а', '', 'б']);
    await choose(labels.table.row, labels.table.headerRow);
    expect(json()[0]!.content![0]!.content![0]!.type).toBe('tableHeader');
    await choose(labels.table.column, labels.table.headerColumn);
    expect(json()[0]!.content![1]!.content![0]!.type).toBe('tableHeader');

    focus(after('а'));
    await user.click(await tool(labels.table.fill));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Синяя' }));
    expect(JSON.stringify(json())).toContain('"fill":"info"');

    await choose(labels.table.column, labels.table.deleteColumn);
    expect(cells()).toEqual([
      ['', '', ''],
      ['', '', 'б'],
      ['', '', ''],
    ]);
    focus(after('б'));
    await user.click(await tool(labels.table.row));
    await user.click(await option(labels.table.deleteRow));
    expect(cells()).toHaveLength(2);
  });

  test('таблица: выделенные ячейки объединяются и разделяются', async () => {
    const { user } = setup(doc(table(['а', 'б']), paragraph()));
    focus(4);
    act(() => void editor().commands.setCellSelection({ anchorCell: 2, headCell: 7 }));
    await user.click(await tool(labels.table.cells));
    await user.click(await option(labels.table.merge));
    expect(json()[0]!.content![0]!.content).toMatchObject([{ attrs: { colspan: 2 } }]);
    focus(after('а'));
    await user.click(await tool(labels.table.cells));
    await user.click(await option(labels.table.split));
    expect(json()[0]!.content![0]!.content).toHaveLength(2);
  });

  const columns = (...texts: string[]): JSONContent => ({
    type: 'columns',
    content: texts.map((text) => ({ type: 'column', content: [paragraph(text)] })),
  });
  const columnTexts = () => json()[0]!.content!.map((column) => column.content![0]!.content?.[0]?.text ?? '');

  test('колонки: добавить, переставить, расширить, удалить', async () => {
    const { user } = setup(doc(columns('а', 'б'), paragraph()));
    focus(4);
    await user.click(await tool(labels.columns.wide));
    expect(json()[0]!.attrs).toEqual({ wide: 1 });
    await user.click(await tool(labels.columns.moveRight));
    expect([columnTexts(), json()[0]!.attrs]).toEqual([['б', 'а'], { wide: 2 }]);
    await user.click(await tool(labels.columns.moveLeft));
    await user.click(await tool(labels.columns.add));
    expect([columnTexts(), json()[0]!.attrs]).toEqual([['а', '', 'б'], { wide: 1 }]);
    expect(await tool(labels.columns.add)).toHaveAttribute('aria-disabled', 'true');
    await user.click(await tool(labels.columns.delete));
    expect(columnTexts()).toEqual(['а', 'б']);
    await user.click(await tool(labels.columns.delete));
    expect([columnTexts(), json()[0]!.attrs]).toEqual([['б'], { wide: null }]);

    for (let i = 0; i < 6; i += 1) await user.click(await tool(labels.undo));
    expect([columnTexts(), json()[0]!.attrs]).toEqual([['а', 'б'], { wide: null }]);
  });

  test('подсказка меняет вид, вложенный блок даёт перейти к внешнему', async () => {
    const callout = { type: 'callout', attrs: { kind: 'info' }, content: [paragraph('важно')] };
    const { user } = setup(doc({ type: 'columns', content: [{ type: 'column', content: [callout] }] }, paragraph()));
    focus(5);
    await user.click(await tool(labels.calloutKinds.error));
    expect(JSON.stringify(json())).toContain('"kind":"error"');
    expect(screen.getByRole('note', { name: labels.calloutKinds.error })).toBeInTheDocument();

    await user.click(await tool(labels.outerBlock));
    await user.click(await tool(labels.columns.add));
    expect(json()[0]!.content).toHaveLength(2);
  });

  test('кнопка удаляет блок, отмена возвращает', async () => {
    const { user } = setup(doc(table(['а']), paragraph('после')));
    focus(4);
    await user.click(await tool(labels.deleteBlock));
    expect(types()).toEqual(['paragraph']);
    await user.click(await tool(labels.undo));
    expect(types()).toEqual(['table', 'paragraph']);
  });

  test('Alt+F10 переводит к инструментам с клавиатуры', async () => {
    setup(doc({ type: 'callout', content: [paragraph('а')] }, paragraph()));
    focus(3);
    await tool(labels.calloutKinds.info);
    press('F10', { altKey: true });
    expect(await tool(labels.calloutKinds.info)).toHaveFocus();
  });
});

test('оглавление следует за заголовками, название меняется, список сворачивается', async () => {
  const heading = { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Раз' }] };
  const { user } = setup(doc({ type: 'tableOfContents' }, heading, paragraph()));
  const list = async () => within((await screen.findByLabelText(labels.contents.title)).closest('div')!.parentElement!);
  expect((await list()).getByRole('button', { name: 'Раз' })).toBeInTheDocument();

  focus(4);
  type('!');
  expect(await (await list()).findByRole('button', { name: /!/ })).toBeInTheDocument();
  await user.type(screen.getByLabelText(labels.contents.title), 'План');
  expect(json()[0]!.attrs).toEqual({ title: 'План' });

  const toggle = await tool(labels.contents.hide);
  await user.click(toggle);
  expect((await list()).queryByRole('button', { name: /!/ })).not.toBeInTheDocument();
});

test('код: выбор языка и копирование', async () => {
  const { user } = setup(doc({ type: 'codeBlock', content: [{ type: 'text', text: 'let a = 1' }] }, paragraph()));
  await user.selectOptions(await screen.findByLabelText(labels.code.language), 'javascript');
  expect(json()[0]!.attrs).toMatchObject({ language: 'javascript' });
  expect(surface().querySelector('.hljs-keyword')).toHaveTextContent('let');
  await user.click(await tool(labels.copy));
  expect(await navigator.clipboard.readText()).toBe('let a = 1');
  expect(await tool(labels.copied)).toBeInTheDocument();
});

describe.each([
  ['columns', { type: 'columns', content: [{ type: 'column', content: [paragraph('а')] }] }],
  ['tableOfContents', { type: 'tableOfContents' }],
  ['secretBlock', { type: 'secretBlock', attrs: { title: 'Почта' } }],
  ['image', { type: 'image', attrs: { imageId: 'photo' } }],
  ['diagram', { type: 'diagram', attrs: { imageId: 'scheme' } }],
])('%s', (nodeType, block) => {
  test.each([
    ['Backspace', doc(block, paragraph('текст')), 'start'],
    ['Delete', doc(paragraph('текст'), block, paragraph()), 'end'],
  ])('%s сначала выделяет, потом удаляет', (key, content, side) => {
    setup(content);
    const text = editor().state.doc;
    let position = 0;
    text.descendants((node, pos) => {
      if (node.text === 'текст') position = side === 'start' ? pos : pos + node.nodeSize;
    });
    focus(position);
    press(key);
    expect(types()).toContain(nodeType);
    expect(editor().state.selection.toJSON()).toMatchObject({ type: 'node' });
    press(key);
    expect(types()).not.toContain(nodeType);
    expect(editor().getText()).toContain('текст');
    act(() => void editor().commands.undo());
    expect(types()).toContain(nodeType);
  });
});

describe('только чтение', () => {
  const content = doc(
    { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [paragraph('дело')] }] },
    { type: 'noteLink', attrs: { noteId: 'n1' }, content: [{ type: 'text', text: 'Рецепты' }] },
    { type: 'codeBlock', content: [{ type: 'text', text: 'код' }] },
    { type: 'tableOfContents', attrs: { title: 'План' } },
    paragraph(),
  );

  test('ничего нельзя изменить, ссылка на заметку открывается', async () => {
    const { user } = setup(content, { isEditable: false });
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(surface()).toHaveAttribute('contenteditable', 'false');
    const before = json();
    await user.click(await screen.findByRole('checkbox'));
    expect(json()).toEqual(before);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(labels.contents.title)).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Рецепты' }));
    expect(onNavigate).toHaveBeenCalledWith('/notes/n1');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('документ новой версии открывается без правки и сохранения', () => {
    setup(doc(paragraph('текст'), { type: 'formula' }));
    expect(screen.getByRole('alert')).toHaveTextContent(labels.unsupported);
    expect(surface()).toHaveAttribute('contenteditable', 'false');
    expect(surface()).toHaveTextContent('текст');
    expect(onChange).not.toHaveBeenCalled();
  });
});

test('открытие не считается правкой, набор считается', () => {
  setup(doc(paragraph('текст')));
  expect(onChange).not.toHaveBeenCalled();
  focus();
  type('!');
  expect(onChange.mock.lastCall![0]()).toMatchObject(doc(paragraph('текст!')));
});

vi.mock('./images/compress', async (original) => ({
  ...(await original<typeof import('./images/compress')>()),
  // В jsdom нет холста, само сжатие проверяется в браузере
  prepareImage: vi.fn(async (source: File) => {
    if (source.name.startsWith('плохой')) throw new ImageError('unreadable');
    return { ...file(), width: source.name.length };
  }),
}));

describe('картинка', () => {
  const photo = (name = 'кот.png') => new File(['x'], name, { type: 'image/png' });
  const transfer = (files: File[], html = '') => ({
    files,
    getData: (type: string) => (type === 'text/html' ? html : ''),
    types: ['Files'],
  });
  /** jsdom не умеет создавать события с файлами. */
  const send = (type: 'paste' | 'drop', data: object) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { clipboardData: data, dataTransfer: data, clientX: 1, clientY: 1 });
    act(() => void surface().dispatchEvent(event));
  };
  const image = { type: 'image', attrs: { imageId: 'new', src: null, width: 100, alt: '' } };

  test('выбирается файлом, отмена убирает', async () => {
    const { user } = setup(doc(paragraph('до')));
    focus();
    const pick = vi.spyOn(HTMLInputElement.prototype, 'click');
    await user.click(await tool(labels.insert));
    await user.click(await option(labels.insertItems.image));
    expect(pick).toHaveBeenCalled();
    await user.upload(screen.getByTestId('image-files'), [photo()]);
    await waitFor(() => expect(json()).toContainEqual(image));
    expect(added).toHaveBeenCalledOnce();
    expect(editor().getText()).toContain('до');
    act(() => void editor().commands.undo());
    expect(types()).not.toContain('image');
  });

  test('вставляется из буфера и перетаскиванием', async () => {
    setup();
    focus();
    send('paste', transfer([photo()], '<img src="https://example.com/a.png">'));
    await waitFor(() => expect(json()).toContainEqual(image));
    send('drop', transfer([photo()]));
    await waitFor(() => expect(added).toHaveBeenCalledTimes(2));
  });

  test('вместе с текстом остаётся ссылкой на чужой сайт', async () => {
    setup();
    focus();
    const html = '<p>Статья</p><img src="https://example.com/a.png"><img src="data:image/png;base64,AAAA">';
    act(() => void editor().view.pasteHTML(html, new Event('paste') as ClipboardEvent));
    expect(json().filter(({ type: name }) => name === 'image')).toMatchObject([
      { attrs: { src: 'https://example.com/a.png', imageId: null } },
    ]);
    expect(added).not.toHaveBeenCalled();
  });

  test('новый блок не заменяет выделенную картинку, а встаёт после неё', async () => {
    const { user } = setup(doc({ type: 'image', attrs: { imageId: 'photo' } }, paragraph('после')));
    focus();
    act(() => void editor().commands.setNodeSelection(0));
    await user.click(await tool(labels.insert));
    await user.click(await option(labels.insertItems.contents));
    act(() => void editor().commands.setNodeSelection(0));
    send('paste', transfer([photo()]));
    await waitFor(() => expect(types()).toEqual(['image', 'image', 'paragraph', 'tableOfContents', 'paragraph']));
  });

  test('нечитаемый файл не меняет текст и не мешает остальным', async () => {
    setup(doc(paragraph('текст')));
    focus();
    send('paste', transfer([photo('плохой.heic'), photo()]));
    await waitFor(() => expect(json()).toContainEqual(image));
    expect(added).toHaveBeenCalledOnce();
    expect(editor().getText()).toContain('текст');
  });

  test('ширина, описание и просмотр', async () => {
    const { user } = setup(doc({ type: 'image', attrs: { imageId: 'photo' } }, paragraph()));
    focus();
    act(() => void editor().commands.setNodeSelection(0));
    await user.click(await tool(`${labels.image.width}: 100%`));
    await user.click(await screen.findByRole('menuitemradio', { name: '50%' }));
    expect(json()[0]!.attrs).toMatchObject({ width: 50 });

    act(() => void editor().commands.setNodeSelection(0));
    await user.click(await tool(labels.image.alt));
    await user.type(await screen.findByRole('textbox', { name: labels.image.alt }), 'Кот{Enter}');
    expect(json()[0]!.attrs).toMatchObject({ alt: 'Кот', width: 50 });
    expect(screen.getByRole('img', { name: 'Кот' })).toHaveAttribute('src', 'blob:photo');

    act(() => void editor().commands.setNodeSelection(0));
    await user.click(await tool(labels.image.open));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: labels.image.zoomIn }));
    expect(dialog.getByText('125%')).toBeInTheDocument();
  });

  test('загрузка и недоступная картинка видны', async () => {
    setup(
      doc(
        { type: 'image', attrs: { imageId: 'slow' } },
        { type: 'image', attrs: { imageId: 'нет', alt: 'Старое фото' } },
        paragraph(),
      ),
    );
    expect(await screen.findByRole('status', { name: labels.image.loading })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: `Старое фото. ${labels.image.missing}` })).toBeInTheDocument();
  });

  test('из другой заметки получает свою копию', async () => {
    setup(doc({ type: 'image', attrs: { imageId: 'foreign' } }, paragraph()));
    await waitFor(() => expect(json()[0]!.attrs).toMatchObject({ imageId: 'own' }));
  });

  test('при чтении открывается нажатием и не меняет ширину', async () => {
    const { user } = setup(doc({ type: 'image', attrs: { imageId: 'photo', alt: 'Кот' } }), { isEditable: false });
    expect(document.querySelector('[data-resize-handle]')).not.toBeInTheDocument();
    await user.click(screen.getByRole('img', { name: 'Кот' }));
    expect(await screen.findByRole('dialog', { name: 'Кот' })).toBeInTheDocument();
  });
});

describe('схема', () => {
  const ORIGIN = 'https://embed.diagrams.net';
  // Наименьший PNG: подпись файла и заголовок с размером 3 на 2
  const bytes = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 3, 0, 0, 0, 2];
  const png = `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`;
  const frame = async () => (await screen.findByTitle(labels.image.diagramEditor)) as HTMLIFrameElement;
  const receive = async (message: object, options: MessageEventInit = {}) => {
    const source = (await frame()).contentWindow;
    const event = new MessageEvent('message', { data: JSON.stringify(message), origin: ORIGIN, source, ...options });
    act(() => void window.dispatchEvent(event));
  };

  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true })));

  async function openNew() {
    const result = setup(doc(paragraph('до')));
    focus();
    expect(document.querySelector('iframe')).not.toBeInTheDocument();
    await result.user.click(await tool(labels.insert));
    await result.user.click(await option(labels.insertItems.diagram));
    return result;
  }

  test('создаётся после сохранения', async () => {
    await openNew();
    const sent = vi.spyOn((await frame()).contentWindow!, 'postMessage').mockImplementation(() => {});
    expect((await frame()).src).toMatch(`${ORIGIN}/`);
    await receive({ event: 'init' });
    await receive({ event: 'save', xml: '<x/>' });
    expect(sent.mock.calls.map(([message]) => JSON.parse(message as string).action)).toEqual(['load', 'export']);
    expect(sent.mock.calls.every(([, origin]) => (origin as unknown) === ORIGIN)).toBe(true);
    await receive({ event: 'export', data: png });
    expect(json()).toContainEqual({ type: 'diagram', attrs: { imageId: 'new', alt: '' } });
    expect(added).toHaveBeenCalledWith({ mimeType: 'image/png', data: new Uint8Array(bytes), width: 3, height: 2 });
  });

  test('закрытие без сохранения ничего не меняет', async () => {
    await openNew();
    const before = json();
    await receive({ event: 'init' });
    await receive({ event: 'exit' });
    await waitFor(() => expect(screen.queryByTitle(labels.image.diagramEditor)).not.toBeInTheDocument());
    expect(json()).toEqual(before);
  });

  test('сообщения от чужих окон не действуют', async () => {
    await openNew();
    await receive({ event: 'init' });
    await receive({ event: 'export', data: png }, { origin: 'https://evil.example' });
    await receive({ event: 'export', data: png }, { source: window });
    await receive({ event: 'export', data: 'data:image/svg+xml,<svg/>' });
    expect(added).not.toHaveBeenCalled();
    expect(await frame()).toBeInTheDocument();
  });

  test('изменённая схема получает новый файл, прежний остаётся для отмены', async () => {
    const { user } = setup(doc({ type: 'diagram', attrs: { imageId: 'scheme', alt: 'План' } }, paragraph()));
    focus();
    act(() => void editor().commands.setNodeSelection(0));
    await user.click(await tool(labels.image.editDiagram));
    const sent = vi.spyOn((await frame()).contentWindow!, 'postMessage').mockImplementation(() => {});
    await receive({ event: 'init' });
    expect(JSON.parse(sent.mock.calls[0]![0] as string)).toMatchObject({
      action: 'load',
      xml: `data:image/png;base64,${btoa('\x01\x02')}`,
    });
    await receive({ event: 'export', data: png });
    expect(json()[0]!.attrs).toEqual({ imageId: 'new', alt: 'План' });
    act(() => void editor().commands.undo());
    expect(json()[0]!.attrs).toEqual({ imageId: 'scheme', alt: 'План' });
  });

  test.each([
    ['без сети', () => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)],
    ['на телефоне', () => vi.stubGlobal('matchMedia', () => ({ matches: false }))],
  ])('%s редактор не открывается', async (_name, prepare) => {
    prepare();
    await openNew();
    expect(screen.queryByTitle(labels.image.diagramEditor)).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

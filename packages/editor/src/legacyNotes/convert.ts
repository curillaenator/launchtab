import type { JSONContent } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';
import { decompressFromBase64 } from 'lz-string';
import { MAX_COLUMNS } from '../blocks/columns';
import type { CalloutKind } from '../colors';
import { getNoteSchema, openDocument } from '../document';
import { toHref } from '../href';
import type { ImageFile } from '../images/context';
import { isExternalImage } from '../images/nodes';
import { fitsDatabase, pngFromDataUrl } from '../images/png';
import { SCHEMA_VERSION } from '../schemaVersion';
import { toCellFill, toTextColor } from './colors';
import { toEmoji } from './emoji';
import { imageFromDataUrl } from './imageFile';

export interface ConvertedNote {
  content: JSONContent;
  images: { id: string; file: ImageFile }[];
  /**
   * Что перенести не удалось. Здесь только имена узлов, атрибутов и цвета, без содержимого заметки:
   * отчёт можно вывести на экран и в журнал.
   */
  problems: string[];
}

type Attributes = Record<string, unknown>;
type Mark = NonNullable<JSONContent['marks']>[number];

/** Тело старой заметки: документ TipTap 2 в LZString. */
export const readLegacyBody = (body: string): JSONContent => JSON.parse(decompressFromBase64(body));

const CALLOUTS: Record<string, CalloutKind> = { info: 'info', warn: 'warning', success: 'success', error: 'error' };
const OLD_CONTENTS_TITLE = 'Table of content';
const PLAIN_MARKS = ['bold', 'italic', 'underline', 'strike'];
/** Блоки, которые переносятся под тем же именем и без атрибутов. */
const SAME_BLOCKS = ['bulletList', 'listItem', 'blockquote', 'tableRow'];

/** Эмодзи стал текстом и сливается с соседним, если оформлен так же. */
const joinTexts = (nodes: JSONContent[]) =>
  nodes.reduce<JSONContent[]>((joined, node) => {
    const previous = joined.at(-1);
    const isSame =
      node.type === 'text' &&
      previous?.type === 'text' &&
      JSON.stringify(node.marks) === JSON.stringify(previous.marks);
    return isSame ? [...joined.slice(0, -1), { ...previous, text: previous.text! + node.text }] : [...joined, node];
  }, []);

/** Переводит заметку старого приложения в новую схему. createId создаёт ID картинок. */
export function convertLegacyNote(legacy: JSONContent, createId: () => string): ConvertedNote {
  const images: ConvertedNote['images'] = [];
  const problems: string[] = [];
  const report = (problem: string) => void problems.push(problem);

  /** Атрибуты узла. О тех, которых нет в списке, сообщает. Отброшенные намеренно перечислены в dropped. */
  function read<T extends string>(node: JSONContent | Mark, known: readonly T[], dropped: readonly string[] = []) {
    const attrs: Attributes = node.attrs ?? {};
    for (const [name, value] of Object.entries(attrs)) {
      const isKnown = (known as readonly string[]).includes(name) || dropped.includes(name);
      if (!isKnown && value !== null && value !== undefined) report(`атрибут ${node.type}.${name}`);
    }
    return attrs as Partial<Record<T, unknown>>;
  }

  function align(node: JSONContent, value: unknown) {
    if (value === 'center' || value === 'right') return { textAlign: value };
    if (value && value !== 'left' && value !== 'justify') report(`выравнивание ${node.type}`);
    return { textAlign: null };
  }

  // ===== Текст =====

  function convertMarks(node: JSONContent): Mark[] {
    const marks = (node.marks ?? []).flatMap((mark): Mark[] => {
      if (PLAIN_MARKS.includes(mark.type)) {
        read(mark, []);
        return [{ type: mark.type }];
      }
      if (mark.type === 'code') {
        read(mark, []);
        return [{ type: 'code' }];
      }
      if (mark.type === 'link') {
        const href = toHref(String(read(mark, ['href'], ['target', 'rel', 'class']).href ?? ''));
        if (!href) report('адрес ссылки');
        return href ? [{ type: 'link', attrs: { href } }] : [];
      }
      if (mark.type === 'textStyle') {
        const { color } = read(mark, ['color']);
        const name = toTextColor(color);
        if (name === undefined) report(`цвет текста ${String(color)}`);
        return name ? [{ type: 'textStyle', attrs: { color: name } }] : [];
      }
      report(`метка ${mark.type}`);
      return [];
    });
    const code = marks.find((mark) => mark.type === 'code');
    if (code && marks.length > 1) report('метки вместе с code');
    return code ? [code] : marks;
  }

  const textNode = (text: string, marks: Mark[]): JSONContent => ({
    type: 'text',
    text,
    ...(marks.length > 0 && { marks }),
  });

  const convertInline = (nodes: JSONContent[] = []) => joinTexts(convertEachInline(nodes));

  function convertEachInline(nodes: JSONContent[]): JSONContent[] {
    return nodes.flatMap((node): JSONContent[] => {
      if (node.type === 'text') return node.text ? [textNode(node.text, convertMarks(node))] : [];
      if (node.type === 'hardBreak') {
        read(node, []);
        return [{ type: 'hardBreak' }];
      }
      if (node.type === 'emoji') {
        const { shortName } = read(node, ['shortName']);
        const symbol = toEmoji(shortName);
        if (!symbol) report('имя эмодзи');
        const text = symbol ?? String(shortName ?? '');
        return text ? [textNode(text, convertMarks(node))] : [];
      }
      report(`узел ${node.type}`);
      return node.content ? convertEachInline(node.content) : [];
    });
  }

  const withContent = (node: JSONContent, content: JSONContent[]): JSONContent =>
    content.length > 0 ? { ...node, content } : node;

  // ===== Картинки =====

  function addFile(file: ImageFile | null, name: string): string | null {
    if (!file || !fitsDatabase(file)) {
      report(file ? `размер ${name}` : `файл ${name}`);
      return null;
    }
    const id = createId();
    images.push({ id, file });
    return id;
  }

  function convertImage(node: JSONContent): JSONContent[] {
    const { src } = read(node, ['src'], ['scale', 'pos', 'height']);
    // Форма загрузки, в которую ничего не загрузили
    if (!src) return [];
    const common = { width: 100, alt: '' };
    if (isExternalImage(src)) return [{ type: 'image', attrs: { imageId: null, src, ...common } }];
    const imageId = addFile(imageFromDataUrl(String(src)), 'image');
    return imageId ? [{ type: 'image', attrs: { imageId, src: null, ...common } }] : [];
  }

  function convertDiagram(node: JSONContent): JSONContent[] {
    const { xmlpng } = read(node, ['xmlpng']);
    if (!xmlpng) return [];
    const imageId = addFile(pngFromDataUrl(String(xmlpng)), 'drawio');
    return imageId ? [{ type: 'diagram', attrs: { imageId, alt: '' } }] : [];
  }

  // ===== Таблицы =====

  /** Ширина столбцов хранилась у таблицы, а в новой схеме у каждой ячейки. */
  function convertTable(table: JSONContent): JSONContent {
    const { columnWidths } = read(table, ['columnWidths'], ['filters', 'sort', 'summaryRow', 'calcColumn', 'style']);
    const widths = Array.isArray(columnWidths) ? columnWidths.map((width) => Math.round(Number(width)) || 0) : [];
    /** Сколько ещё строк столбец занят ячейкой сверху. */
    const occupied: number[] = [];

    const rows = (table.content ?? []).map((row) => {
      read(row, []);
      let column = 0;
      const cells = (row.content ?? []).map((cell) => {
        while (occupied[column]) column += 1;
        const attrs = read(cell, ['colspan', 'rowspan', 'colwidth', 'backgroundColor']);
        const colspan = Number(attrs.colspan) || 1;
        const rowspan = Number(attrs.rowspan) || 1;
        const own = Array.isArray(attrs.colwidth) && attrs.colwidth.length === colspan ? attrs.colwidth : null;
        const common = Array.from({ length: colspan }, (_, index) => widths[column + index] ?? 0);
        for (let index = 0; index < colspan; index += 1) occupied[column + index] = rowspan;
        column += colspan;

        const isHeader = cell.type === 'tableHeader';
        if (!isHeader && cell.type !== 'tableCell') report(`узел ${cell.type}`);
        const fill = toCellFill(attrs.backgroundColor);
        if (fill === undefined) report('заливка ячейки');
        return {
          type: isHeader ? 'tableHeader' : 'tableCell',
          attrs: {
            colspan,
            rowspan,
            colwidth: common.some(Boolean) ? common : own,
            // Светло-серый был обычным цветом шапки, у новой он свой
            fill: isHeader && fill === 'muted' ? null : (fill ?? null),
          },
          content: convertBlocks(cell.content),
        };
      });
      occupied.forEach((rowsLeft, index) => (occupied[index] = Math.max(0, rowsLeft - 1)));
      return { type: 'tableRow', content: cells };
    });
    return { type: 'table', content: rows };
  }

  // ===== Блоки =====

  function convertColumns(grid: JSONContent): JSONContent[] {
    const { fatBlockIdx } = read(grid, ['fatBlockIdx'], ['blocksCount', 'timestamp', 'blocksGridId']);
    const columns = (grid.content ?? []).map((column) => {
      read(column, [], ['blocksGridId']);
      return { type: 'column', content: convertBlocks(column.content) };
    });
    if (columns.length > MAX_COLUMNS) report('число колонок');
    const wide = typeof fatBlockIdx === 'number' && columns[fatBlockIdx] ? fatBlockIdx + 1 : null;
    return Array.from({ length: Math.ceil(columns.length / MAX_COLUMNS) }, (_, part) => ({
      type: 'columns',
      attrs: { wide: part === 0 && wide !== null && wide <= MAX_COLUMNS ? wide : null },
      content: columns.slice(part * MAX_COLUMNS, (part + 1) * MAX_COLUMNS),
    }));
  }

  function convertNoteLink(node: JSONContent): JSONContent {
    const to = String(read(node, ['to']).to ?? '');
    const noteId = /^\/notes\/([^/?#]+)$/.exec(to)?.[1];
    const inline = convertInline(node.content);
    if (noteId) return withContent({ type: 'noteLink', attrs: { noteId: decodeURIComponent(noteId) } }, inline);

    const href = toHref(to);
    if (!href) report('адрес routeLink');
    const texts = inline.length > 0 ? inline : [textNode(to || '/', [])];
    const link = { type: 'link', attrs: { href } };
    const content = href
      ? texts.map((item) => {
          const marks = item.marks?.filter(({ type }) => type !== 'link') ?? [];
          return item.type === 'text' && marks[0]?.type !== 'code' ? { ...item, marks: [...marks, link] } : item;
        })
      : texts;
    return { type: 'paragraph', attrs: { textAlign: null }, content };
  }

  function convertBlock(node: JSONContent): JSONContent[] {
    const { type = '', content = [] } = node;
    if (SAME_BLOCKS.includes(type)) {
      read(node, []);
      return [{ type, content: convertBlocks(content) }];
    }
    switch (type) {
      case 'paragraph':
        return [withContent({ type, attrs: align(node, read(node, ['textAlign']).textAlign) }, convertInline(content))];
      case 'heading': {
        const { level, textAlign } = read(node, ['level', 'textAlign'], ['id']);
        return [withContent({ type, attrs: { ...align(node, textAlign), level: level ?? 1 } }, convertInline(content))];
      }
      case 'orderedList': {
        const { start, type: style } = read(node, ['start', 'type']);
        return [{ type, attrs: { start: start ?? 1, type: style ?? null }, content: convertBlocks(content) }];
      }
      case 'taskList': {
        // В новой схеме выравнивание есть только у абзацев
        const { textAlign } = align(node, read(node, ['textAlign']).textAlign);
        const items = convertBlocks(content);
        if (!textAlign) return [{ type, content: items }];
        const alignParagraphs = (item: JSONContent): JSONContent => ({
          ...item,
          ...(item.type === 'paragraph' && { attrs: { textAlign: item.attrs?.textAlign ?? textAlign } }),
          ...(item.content && { content: item.content.map(alignParagraphs) }),
        });
        return [{ type, content: items.map(alignParagraphs) }];
      }
      case 'taskItem':
        return [
          { type, attrs: { checked: read(node, ['checked']).checked === true }, content: convertBlocks(content) },
        ];
      case 'horizontalRule':
        read(node, []);
        return [{ type }];
      case 'codeBlock': {
        const { language } = read(node, ['language']);
        return [withContent({ type, attrs: { language: language ?? null } }, convertInline(content))];
      }
      case 'info': {
        const { infoType } = read(node, ['infoType']);
        const kind = CALLOUTS[String(infoType ?? 'info')];
        if (!kind) report('вид info');
        return [{ type: 'callout', attrs: { kind: kind ?? 'info' }, content: convertBlocks(content) }];
      }
      case 'table':
        return [convertTable(node)];
      case 'blocksGrid':
        return convertColumns(node);
      case 'tableOfContent': {
        const { title, minLevel, maxLevel } = read(node, ['title', 'minLevel', 'maxLevel'], ['timestamp']);
        if ((minLevel ?? 1) !== 1 || (maxLevel ?? 6) !== 6) report('уровни tableOfContent');
        // Непереведённое название по умолчанию: новое оглавление подпишет себя само
        const own = !title || title === OLD_CONTENTS_TITLE ? '' : String(title);
        return [{ type: 'tableOfContents', attrs: { title: own } }];
      }
      case 'routeLink':
        return [convertNoteLink(node)];
      case 'image':
        return convertImage(node);
      case 'drawio':
        return convertDiagram(node);
      default:
        // Блок незнаком, но его текст не пропадёт
        report(`узел ${type}`);
        return content.some((child) => child.type === 'text')
          ? [{ type: 'paragraph', attrs: { textAlign: null }, content: convertInline(content) }]
          : content.flatMap(convertBlock);
    }
  }

  /** Пустым не бывает ни документ, ни колонка, ни ячейка. */
  function convertBlocks(nodes: JSONContent[] = []): JSONContent[] {
    const blocks = nodes.flatMap(convertBlock);
    return blocks.length > 0 ? blocks : [{ type: 'paragraph', attrs: { textAlign: null } }];
  }

  if (legacy.type !== 'doc') report(`документ ${legacy.type}`);
  const content = { type: 'doc', content: convertBlocks(legacy.content) };
  if (!openDocument(content, SCHEMA_VERSION).isSupported) {
    report('документ не подходит под новую схему');
    return { content, images, problems };
  }
  // Порядок меток и атрибуты по умолчанию такие же, как после сохранения в редакторе
  return { content: Node.fromJSON(getNoteSchema(), content).toJSON(), images, problems };
}
